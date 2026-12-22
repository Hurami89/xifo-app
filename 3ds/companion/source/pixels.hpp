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
    void panel(int x,int y,int w,int h,Color c=pane,Color edge=line) const {
        box(x+2,y,w-4,h,edge); box(x,y+2,w,h-4,edge);
        box(x+1,y+2,w-2,h-4,c); box(x+2,y+1,w-4,h-2,c);
    }
    void gemMark(int x,int y,int n,Color a,Color b) const {
        for (int j=-n;j<=n;++j) {
            const int d=(n-(j<0 ? -j : j))*2/3;
            box(x-d,y+j,d,1,j<0 ? a : b);
            box(x,y+j,d+1,1,j<0 ? b : 0x405fb2);
            dot(x-d/3,y+j,j<0 ? ivory : a);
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
            box(x+3,y+2,w-6,1,active ? 0x759ecd : 0x27466e);
            if (int(strlen(s))*6 < w-42) {
                gemMark(x+11,y+h/2,4,active?gold:blue,0x477bd2);
                gemMark(x+w-12,y+h/2,4,active?gold:blue,0x477bd2);
            }
        }
        center(x+w/2,y+(h-7)/2,s,active ? gold : ivory);
    }
};
} // namespace xifo
