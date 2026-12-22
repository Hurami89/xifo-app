#pragma once
#include <stdint.h>
#include <string.h>

namespace xifo {
using Color=uint32_t;
constexpr Color ink=0x08142b, navy=0x102443, pane=0x18365a, line=0x476486, focus=0x1b4873,
    ivory=0xf1f5ff, gold=0xffd888, blue=0xb2c9e5, mint=0x77ead8, rose=0xff9997;

// Five columns per glyph, least significant bit on top. Draw straight into
// libctru's column-major BGR8 buffer; this exact path also runs on the host.
inline const uint8_t *glyph(char c) {
    static constexpr uint8_t letters[][5]={
        {126,9,9,9,126},{127,73,73,73,54},{62,65,65,65,34},{127,65,65,34,28},
        {127,73,73,73,65},{127,9,9,9,1},{62,65,73,73,122},{127,8,8,8,127},
        {0,65,127,65,0},{32,64,65,63,1},{127,8,20,34,65},{127,64,64,64,64},
        {127,2,12,2,127},{127,4,8,16,127},{62,65,65,65,62},{127,9,9,9,6},
        {62,65,81,33,94},{127,9,25,41,70},{38,73,73,73,50},{1,1,127,1,1},
        {63,64,64,64,63},{31,32,64,32,31},{127,32,24,32,127},{99,20,8,20,99},
        {3,4,120,4,3},{97,81,73,69,67}
    };
    static constexpr uint8_t numbers[][5]={
        {62,81,73,69,62},{0,66,127,64,0},{98,81,73,73,70},{34,65,73,73,54},
        {24,20,18,127,16},{39,69,69,69,57},{62,73,73,73,48},{1,113,9,5,3},
        {54,73,73,73,54},{6,73,73,73,62}
    };
    static constexpr uint8_t symbols[][5]={
        {0,0,0,0,0},{0,0,95,0,0},{35,19,8,100,98},{0,0,3,0,0},{0,62,65,0,0},
        {0,0,65,62,0},{8,8,62,8,8},{0,64,32,0,0},{8,8,8,8,8},{0,96,96,0,0},
        {64,32,16,8,4},{0,54,54,0,0},{8,20,34,65,0},{0,65,34,20,8},{2,1,81,9,6},
        {20,127,20,127,20},{64,64,64,64,64},{0,0,127,0,0}
    };
    if (c>='a' && c<='z') c=char(c-32);
    if (c>='A' && c<='Z') return letters[c-'A'];
    if (c>='0' && c<='9') return numbers[c-'0'];
    const char *chars=" !%'()+,-./:<>?#_|";
    const char *p=strchr(chars,c);
    return symbols[p && c ? p-chars : 14];
}
struct Screen {
    uint8_t *pixels;
    int width;
    void dot(int x,int y,Color c) const {
        if (unsigned(x)>=unsigned(width) || unsigned(y)>=240) return;
        uint8_t *p=pixels+3*(x*240+239-y);
        p[0]=uint8_t(c); p[1]=uint8_t(c>>8); p[2]=uint8_t(c>>16);
    }
    void box(int x,int y,int w,int h,Color c) const {
        for (int i=0;i<w;++i) for (int j=0;j<h;++j) dot(x+i,y+j,c);
    }
    static Color tint(Color a,Color b,unsigned amount) {
        const unsigned back=256-amount;
        return ((((a&0xff00ff)*back+(b&0xff00ff)*amount)>>8)&0xff00ff) |
               ((((a&0xff00)*back+(b&0xff00)*amount)>>8)&0xff00);
    }
    void panel(int x,int y,int w,int h,Color c=pane,Color edge=line) const {
        if (w<12 || h<12) {
            box(x+2,y,w-4,h,edge); box(x,y+2,w,h-4,edge);
            box(x+1,y+2,w-2,h-4,c); box(x+2,y+1,w-4,h-2,c);
            return;
        }
        const bool lit=edge==gold || c==focus;
        const Color high=tint(c,lit?0x467ace:0x344e98,lit?178:127);
        const Color low=tint(c,0x040921,lit?68:146);
        const Color silver=lit?0xffdf95:tint(edge,0xd5e0ff,104);
        for(int j=1;j<h-1;++j) {
            const Color band=tint(high,low,unsigned(256*j/h));
            box(x+1,y+j,w-2,1,band);
        }
        box(x+2,y,w-4,1,silver);box(x+3,y+1,w-6,1,tint(c,silver,75));
        box(x+2,y+h-1,w-4,1,lit?0xcc9141:edge);
        box(x+3,y+h-2,w-6,1,tint(low,silver,77));
        box(x,y+2,1,h-4,silver);box(x+w-1,y+2,1,h-4,edge);
        for(int j=0;j<4;++j) {
            int u=(j&1)?x+w-2:x+1,v=(j&2)?y+h-2:y+1;
            dot(u,v,silver);
            if(w>=75 && h>=24) {
                box((j&1)?u-6:u+1,(j&2)?v-1:v+1,6,1,lit?gold:0xb4a482);
                box((j&1)?u-1:u+1,(j&2)?v-4:v+1,1,4,lit?gold:0xb4a482);
                dot(u,v,0xffe9ad);
            }
        }
    }
    void gemMark(int x,int y,int n,Color a,Color b) const {
        for (int j=-n;j<=n;++j) {
            const int depth=n-(j<0 ? -j : j);
            const int d=depth*2/3;
            const int w=n<8?d:(d>n/2?n/2+(d-n/2)/3:d);
            const int seam=w/3;
            box(x-w,y+j,w-seam,1,j<0 ? a : b);
            box(x-seam,y+j,w+seam+1,1,j<-n/3?tint(a,b,90):j<n/3?b:tint(b,0x273b8d,140));
            if (w>=2) box(x+w-w/3,y+j,w/3+1,1,tint(b,0x151657,93));
            dot(x-seam,y+j,j<0 ? ivory : a);
            if (n>8) dot(x-w,y+j,a);
        }
    }
    void sparkle(int x,int y,int r,Color a) const {
        box(x-r,y,2*r+1,1,a);
        box(x,y-r,1,2*r+1,a);
        dot(x,y,ivory);
    }
    void folio(int x,int y,int w,int h) const {
        panel(x,y,w,h,0x0c2042,0x6d91bd);
        for (int i=0;i<2;++i) {
            const int yy=i?y+h-4:y;
            box(x+4,yy,w-8,4,0x765338);
            box(x+4,yy+1,w-8,1,0xf1d49c);
            for(int j=0;j<2;++j) {
                const int xx=j?x+w-9:x;
                panel(xx,yy-2,9,8,0xb78949,0x654728);
                box(xx+2,yy,5,1,0xffe3ae);
                gemMark(xx+4,yy+1,2,0xafe8ff,0x5985ee);
            }
        }
        box(x+5,y+7,1,h-14,0x304971);
        box(x+w-6,y+7,1,h-14,0x304971);
    }
    void text(int x,int y,const char *s,Color c=ivory,int scale=1,int maxWidth=400) const {
        int limit=x+maxWidth;
        while (*s && x+5*scale<=limit) {
            const uint8_t *g=glyph(*s++);
            for (int i=0;i<5;++i) for (int j=0;j<7;++j)
                if ((g[i]>>j)&1) box(x+i*scale,y+j*scale,scale,scale,c);
            x+=6*scale;
        }
    }
    void center(int x,int y,const char *s,Color c=ivory,int scale=1) const {
        text(x-(6*int(strlen(s))-1)*scale/2,y,s,c,scale);
    }
    void sky() const {
        box(0,0,width,240,ink);
        for (int y=0;y<94;++y) {
            const unsigned n=unsigned(y/3);
            box(0,y,width,1,0x081639+n*0x010203);
        }
        for (int i=0;i<70;++i) {
            const int x=(i*137+79)%width, y=(i*i*41+9*i+4)%88;
            dot(x,y,i%4 ? 0x456580 : 0xa7bce0);
        }
        for(int x=0;x<width;x++) {
            const int h=5+(x*5%51)/3+(x*7%31)/4;
            box(x,94-h,1,h,0x17305a);
            const int near=3+(x*3%43)/4+(x*2%23)/4;
            box(x,94-near,1,near,ink);
        }
        if(width==400) {
            gemMark(265,51,12,0x85b5ff,0x536dde);
            gemMark(300,52,13,0xc3a6ff,0x8e73dc);
            gemMark(282,40,21,0xbafaff,0x45afec);
            sparkle(276,32,3,0xf7edc5);
            sparkle(302,25,2,0x99c8ef);
            sparkle(252,49,1,0xceae84);
        }
    }
    void moonDisk(int x,int y,int day) const {
        int m=(day+886*360+26)%84;
        if (m<0) m+=84;
        const int fraction=m>42 ? m-42 : 42-m;
        for (int j=-17;j<=17;++j) {
            int r=0;
            while ((r+1)*(r+1)+j*j<=17*17) ++r;
            for (int i=-r;i<=r;++i) {
                const int edge=(m>42 ? r-i : i+r);
                dot(x+i,y+j,edge*42<2*r*fraction || fraction==42 ? gold : 0x40597b);
            }
        }
    }
    void button(int x,int y,int w,int h,const char *s,bool active=false) const {
        panel(x,y,w,h,active ? focus : navy,active ? gold : line);
        if (w>=85 && h>=27) {
            if(active)box(x+9,y+2,w-18,1,0x739edd);
            if (int(strlen(s))*6 < w-42) {
                gemMark(x+11,y+h/2,4,active?gold:blue,0x477bd2);
                gemMark(x+w-12,y+h/2,4,active?gold:blue,0x477bd2);
            }
        }
        center(x+w/2+1,y+(h-7)/2+1,s,0x060a23);
        center(x+w/2,y+(h-7)/2,s,active ? gold : ivory);
    }
};
} // namespace xifo
