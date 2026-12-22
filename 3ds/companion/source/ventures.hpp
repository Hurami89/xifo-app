#pragma once
// Native, local-only expedition ledger. No HTTP paths, launcher credentials,
// or writes to game files. A fresh simulation of the same run at a fixed
// time always gives the same report, including after a recall or restart.
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "armory.hpp"
#include "pixels.hpp"
#include "ventures_data.hpp"

namespace xifo {
struct Ventures {
    enum class Page { Party, Route, Confirm, Away, Recall };
    using Camp=venture_data::Camp;
    using Foe=venture_data::Foe;
    static constexpr int times[]={60,3600,7200,14400,28800,43200};
    static constexpr const char *durations[]={"1 MIN TRIAL","1 HOUR","2 HOURS","4 HOURS","8 HOURS","12 HOURS"};
    static constexpr const char *names[]={"Veya","Niri","Fenlo","Una","Kari","Tali"};
    static constexpr int jobs[]={1,3,2,4,5,6};
    static constexpr const char *chains[]={"Fusion","Distortion","Scission","Gravitation","Detonation","Fragmentation"};
    static constexpr const char *elements[]={"Fire","Ice","Wind","Earth","Lightning","Water","Light","Dark"};
    struct Entry { uint32_t id; int job, level, xp; };
    // Fixed-width fields, no pointers or player names on the card.
    struct Journal {
        uint32_t format, serial, bankGil, bankCrystals, bankItems, returned;
        Entry log[36];
        int64_t start;
        int length, recall, size, seed, chain;
        Entry team[6];
        char camp[32];
        uint32_t checksum;
    };
    struct Report {
        int seconds=0, planned=0, kills=0, xp=0, gil=0, crystals=0, items=0;
        int element=0, lastItem=-1, sk=0, foe=0, hp=100;
        bool done=false;
    };
    Journal data{};
    Page page=Page::Party;
    int cursor=0, route=0, duration=0, selected=1, volunteersLevel=10;
    uint32_t partyTag=0;
    const char *path=nullptr;
    bool diskError=false, locked=false, message=false;

    static uint32_t mix(uint32_t x) {
        x^=x<<13; x^=x>>17; x^=x<<5;
        return x;
    }
    static uint32_t fold(const char *text,uint32_t x=2166136261u) {
        while (*text) x=(x^uint8_t(*text++))*16777619u;
        return x ? x : 1;
    }
    static uint32_t sum(const Journal &j) {
        const auto *b=reinterpret_cast<const uint8_t *>(&j);
        uint32_t x=0;
        for (size_t i=0;i<offsetof(Journal,checksum);i++) x=(x*33u)^b[i];
        return x;
    }
    static int cycle(int i,int n) { return (i%n+n)%n; }
    static int cap(int x,int l,int h) { return x<l ? l : x>h ? h : x; }
    static int indexOf(const char *id) {
        if (id[31]==0)
            for (int i=0;i<venture_data::count;i++) if (!strcmp(id,venture_data::camps[i].id)) return i;
        return -1;
    }
    static bool good(const Entry &m) {
        return m.id && m.job>0 && m.job<=22 && m.level>0 && m.level<=75 &&
            m.xp>=0 && m.xp<venture_data::tnl[m.level-1];
    }
    static bool valid(const Journal &j) {
        if (j.format!=0x564e5431 || j.checksum!=sum(j)) return false;
        for (auto &e:j.log) if (e.id && !good(e)) return false;
        if (!j.size) return true;
        if (j.size<1 || j.size>6 || j.start<=0 || j.start>4102444800000LL ||
            j.length<0 || j.length>5 || j.recall < -1 || j.recall>times[j.length] ||
            j.seed<=0 || j.chain<0 || j.chain>1 || indexOf(j.camp)<0) return false;
        for (int k=0;k<j.size;k++) if (!good(j.team[k])) return false;
        return true;
    }
    // Alternating files preserve the previous complete save on a torn write.
    bool file(char *buf,int bank) const {
        if (!path || !*path || strlen(path)>122) return false;
        snprintf(buf,128,"%s%s",path,bank ? ".alt" : "");
        return true;
    }
    bool load(const char *filename) {
        *this=Ventures{};
        path=filename;
        bool exists=false;
        for (int i=0;i<2;++i) {
            char key[128];
            if (!file(key,i)) { locked=diskError=true; return false; }
            FILE *fp=fopen(key,"rb");
            if (!fp) continue;
            exists=true;
            Journal j{};
            char extra;
            bool ok=fread(&j,1,sizeof j,fp)==sizeof j && !fread(&extra,1,1,fp) && feof(fp) && !ferror(fp);
            fclose(fp);
            if (ok && valid(j) && j.serial>data.serial) data=j;
        }
        if (data.size) page=Page::Away;
        locked=diskError=exists && !data.serial;
        return !locked;
    }
    bool commit(Journal &j) {
        if (locked) return false;
        j.format=0x564e5431;
        j.serial=data.serial+1;
        j.checksum=sum(j);
        if (!valid(j)) { diskError=true; return false; }
        if (path) {
            char key[128];
            FILE *fp=file(key,int((j.serial-1)&1)) ? fopen(key,"wb") : nullptr;
            bool ok=fp && fwrite(&j,1,sizeof j,fp)==sizeof j;
            if (fp && fclose(fp)) ok=false;
            if (!ok) { diskError=true; return false; }
        }
        diskError=false;
        data=j;
        return true;
    }

    static bool real(const Card *c) { return c && !c->dead && c->count>0 && c->count<=MaxMates; }
    static int count(const Card *c) { return real(c) ? c->count : 6; }
    static const char *name(const Card *c,int i) { return real(c) ? c->mates[i].name : names[i]; }
    static uint32_t tag(const Card *c) {
        if (!real(c)) return 1;
        uint32_t h=fold(c->name,fold(c->world));
        for (int i=0;i<count(c);i++) h=fold(name(c,i),h)^uint32_t(c->mates[i].job);
        return h;
    }
    Entry member(const Card *c,int i) const {
        int role=real(c) ? cap(c->mates[i].job,1,22) : jobs[i];
        int lv=real(c) ? cap(c->mates[i].level,1,75) : volunteersLevel;
        uint32_t owner=real(c) ? fold(c->name,fold(c->world)) : 1;
        uint32_t id=fold(name(c,i),owner + 43u*unsigned(role)+unsigned(i));
        Entry m{id,role,lv,0};
        for (auto &e:data.log) if (e.id==id && e.job==role && e.level>=lv) return e;
        return m;
    }
    int flags(const Card *c) const { return tag(c)==partyTag ? selected : 1; }
    int num(const Card *c) const {
        int n=0, bits=flags(c);
        for (int i=0;i<count(c);i++) if (bits & (1<<i)) ++n;
        return n;
    }
    int minimum(const Card *c) const {
        int low=75, bits=flags(c);
        if (!bits) return member(c,0).level;
        for (int i=0;i<count(c);i++) if (bits & (1<<i)) {
            int lv=member(c,i).level;
            if (lv<low) low=lv;
        }
        return low;
    }
    static int routes(int lv,int pick,int &index) {
        int n=0;
        index=0;
        for (int i=0;i<venture_data::count;i++) {
            auto &r=venture_data::camps[i];
            if (r.lo<=lv && lv<=r.hi && r.solo==(lv<10)) {
                if (pick==n) index=i;
                ++n;
            }
        }
        return n;
    }
    const Camp &camp(const Card *c) const {
        int k=indexOf(data.camp);
        if (data.size && k>=0) return venture_data::camps[k];
        int n=routes(minimum(c),route,k);
        if (n && route>=n) routes(minimum(c),0,k);
        return venture_data::camps[k];
    }
    static Entry leveled(Entry e,int amount) {
        e.xp+=amount;
        while (e.level<75 && e.xp>=venture_data::tnl[e.level-1]) {
            e.xp-=venture_data::tnl[e.level-1];
            ++e.level;
        }
        if (e.level==75) e.xp=0;
        return e;
    }

    Report report(int64_t now) const {
        Report r;
        if (!data.size) return r;
        const auto &where=camp(nullptr);
        const int length=times[data.length];
        int seconds=now<=data.start ? 0 : now-data.start>=int64_t(length)*1000 ? length :
            int((now-data.start)/1000);
        if (data.recall>=0) seconds=data.recall;
        r.done=seconds==length || data.recall>=0;
        r.seconds=seconds;
        const int kph=where.solo ? 11+data.seed%7 : 18+data.seed%9;
        r.planned=length==60 ? 5 : kph*(length/3600);
        r.kills=r.planned*seconds/length;
        r.xp=(length*3000/3600)*r.kills/r.planned;
        r.hp=r.done ? 0 : 100-(seconds*r.planned%length)*100/length;
        // An encounter is seeded independently of all player input. Recall
        // truncates this plan and cannot reroll completed battles.
        for (int i=0;i<=r.kills;i++) {
            uint32_t roll=mix(uint32_t(data.seed)+uint32_t(i)*1597334677u);
            int idx=where.first+int(roll%unsigned(where.count));
            auto &enemy=venture_data::foes[idx];
            if (i==r.kills) {
                if (!r.done || !i) r.foe=idx;
                break;
            }
            r.foe=idx;
            auto draw=[&roll](int n){ roll=mix(roll); return int(roll%unsigned(n)); };
            const int lv=enemy.lo+draw(enemy.hi-enemy.lo+1);
            if (enemy.beast) r.gil+=cap((lv*(50+draw(51))/100)/(where.solo ? 1 : 6),1,200)*data.size;
            for (int mate=0;mate<data.size;mate++) {
                for (int a=0;a<enemy.count;a++) {
                    auto &drop=venture_data::drops[enemy.first+a];
                    const int chance=where.solo ? 20 : drop.rate==1000 ? 60 : 45;
                    if (draw(100000)<drop.rate*chance && (where.solo || draw(6)==0)) {
                        r.lastItem=drop.item;
                        ++r.items;
                    }
                }
                if (lv>1 && draw(1000)<(where.solo ? 80 : 67)) {
                    ++r.crystals;
                    r.element=enemy.element;
                }
            }
            if (!where.solo && i>=2 && draw(100)<12) ++r.sk;
        }
        if (data.chain && r.kills>0) ++r.sk;
        return r;
    }
    bool depart(const Card *c,int64_t now) {
        if (!num(c) || data.size || locked) return false;
        Journal j=data;
        j.start=now;
        j.length=duration;
        j.recall=-1;
        j.chain=0;
        j.seed=int(mix(uint32_t(now)^data.serial)&0x3fffffff)+1;
        const auto &where=camp(c);
        snprintf(j.camp,sizeof j.camp,"%s",where.id);
        for (int i=0;i<count(c) && j.size<6;i++)
            if (flags(c)&(1<<i)) j.team[j.size++]=member(c,i);
        if (!commit(j)) return false;
        page=Page::Away;
        return true;
    }
    bool collect(int64_t now) {
        auto r=report(now);
        if (!r.done || !data.size) return false;
        Journal j=data;
        for (int i=0;i<j.size;i++) {
            int idx=-1;
            for (int k=0;k<36;k++) {
                if (j.log[k].id==j.team[i].id) { idx=k; break; }
                if (idx<0 && !j.log[k].id) idx=k;
            }
            if (idx<0) idx=int((j.returned*6u+unsigned(i))%36u);
            j.log[idx]=leveled(j.team[i],r.xp);
        }
        ++j.returned;
        j.bankGil+=r.gil;
        j.bankCrystals+=r.crystals;
        j.bankItems+=r.items;
        j.size=0;
        if (!commit(j)) return false;
        page=Page::Party;
        cursor=route=0;
        return true;
    }

    void key(Key k,const Card *c,int64_t now) {
        int h=k==Key::Left ? -1 : k==Key::Right ? 1 : 0;
        int v=k==Key::Up ? -1 : k==Key::Down ? 1 : 0;
        message=false;
        if (!data.size && partyTag!=tag(c)) {
            selected=1;
            partyTag=tag(c);
            cursor=route=0;
            page=Page::Party;
        }
        if (page==Page::Party) {
            if (h || v) cursor=cycle(cursor+h+2*v,count(c));
            if (k==Key::A) {
                if (num(c)<6 || (selected&(1<<cursor))) selected^=1<<cursor;
                else message=true;
                route=0;
            }
            if (k==Key::B) selected=0;
            if (k==Key::Y) {
                if (real(c)) cursor=(cursor/6+1)*6<count(c) ? (cursor/6+1)*6 : 0;
                else volunteersLevel=volunteersLevel==10 ? 1 : volunteersLevel==1 ? 30 :
                    volunteersLevel==30 ? 50 : volunteersLevel==50 ? 70 : 10;
                route=0;
            }
            if (k==Key::X && num(c)) { route=0; page=Page::Route; }
        } else if (page==Page::Route) {
            int index=0;
            if (h) route=cycle(route+h,routes(minimum(c),0,index));
            if (v) duration=cycle(duration+v,6);
            if (k==Key::B) page=Page::Party;
            if (k==Key::A) page=Page::Confirm;
        } else if (page==Page::Confirm) {
            if (k==Key::B) page=Page::Route;
            if (k==Key::A) depart(c,now);
        } else if (page==Page::Away) {
            auto r=report(now);
            if (r.done) {
                if (k==Key::A) collect(now);
                return;
            }
            if (k==Key::B) page=Page::Recall;
            if (k==Key::X && !data.chain && r.hp<=55) {
                Journal j=data;
                j.chain=1;
                commit(j);
            }
        } else if (page==Page::Recall) {
            if (k==Key::B) page=Page::Away;
            if (k==Key::A) {
                Journal j=data;
                j.recall=report(now).seconds;
                if (commit(j)) page=Page::Away;
            }
        }
    }
    void touch(int x,int y,const Card *c,int64_t now) {
        if (x<6 || x>=314 || y<48 || y>=220) return;
        if (!data.size && partyTag!=tag(c)) key(Key::Select,c,now);
        if (page==Page::Party) {
            if (y<170) {
                int row=(y-48)/41;
                int ix=(cursor/6)*6+row*2+(x>=160);
                if (ix<count(c)) {
                    cursor=ix;
                    key(Key::A,c,now);
                }
            } else key(x<133 ? Key::Y : Key::X,c,now);
        } else if (page==Page::Route) {
            if (y<104) key(x<160 ? Key::Left : Key::Right,c,now);
            else if (y<157) key(x<160 ? Key::Up : Key::Down,c,now);
            else key(x<128 ? Key::B : Key::A,c,now);
        } else if (page==Page::Away) {
            const auto r=report(now);
            if (r.done && y>=168) key(Key::A,c,now);
            else if (!r.done && y>=168) key(x<120 ? Key::B : Key::X,c,now);
        } else if (y>=156) key(x<144 ? Key::B : Key::A,c,now);
    }

    // Five hand-built biomes. Location keys vary the silhouettes while
    // wind, waves, lights and actors follow the same display clock.
    static int absdiff(int a,int b) { return a>b ? a-b : b-a; }
    static void stroke(Screen s,int x,int y,int a,int b,Color c) {
        int dx=absdiff(a,x), dy=-absdiff(b,y), d=dx+dy;
        for (;;) {
            s.dot(x,y,c);
            if (x==a && y==b) return;
            int e=2*d;
            if (e>=dy) { d+=dy; x+=x<a ? 1:-1; }
            if (e<=dx) { d+=dx; y+=y<b ? 1:-1; }
        }
    }
    static void ellipse(Screen s,int x,int y,int w,int h,Color c) {
        int half=w;
        for(int j=0;j<=h;j++) {
            while (half>0 && half*half*h*h+j*j*w*w>w*w*h*h) --half;
            s.box(x-half,y-j,2*half+1,1,c);
            if(j) s.box(x-half,y+j,2*half+1,1,c);
        }
    }
    static void tower(Screen s,int x,int base,int height,Color wall,int tick,bool spire) {
        int y=base-height,w=height/7+1;
        Color shade=Screen::tint(wall,0x121533,109), lit=Screen::tint(wall,0xffdfab,83);
        s.box(x-w,y,w*2,height,wall);
        s.box(x-w,y,w-1,height,shade);
        s.box(x+w-2,y,2,height,lit);
        for(int j=0;j<height-6;j+=10) {
            s.box(x-w,y+j,2*w,1,shade);
            if(j>=4) for (int k=-1;k<=1;k++) {
                s.box(x+k*(w-3),y+j+3,2,5,ink);
                if((k+height+j)%3) s.box(x+k*(w-3),y+j+4,1,3,0xffcc7a);
            }
        }
        s.box(x-w-2,y-2,2*w+4,4,shade);
        s.box(x-w-2,y-2,2*w+4,1,lit);
        if (spire) {
            for(int i=0;i<w*2+4;i++) {
                s.box(x-i/2,y-2*w-6+i,i/2+1,1,shade);
                s.box(x,y-2*w-6+i,i/2+1,1,wall);
                s.dot(x+i/2,y-2*w-6+i,lit);
            }
            y-=2*w+4;
        } else {
            for (int k=-w;k<w;k+=4) s.box(x+k,y-6,3,5,wall);
        }
        s.box(x,y-13,1,12,shade);
        for (int j=0;j<10;j++) {
            s.box(x+j+1,y-13+((tick+j)/4)%2,1,4-j/4,0xa84849);
            s.dot(x+j+1,y-13+((tick+j)/4)%2,gold);
        }
    }
    static void palm(Screen s,int x,int y,int dir,int tick) {
        for(int i=0;i<72;i++) {
            int u=x+dir*i*i/330;
            s.box(u,y-i,9-i/12,1,i%6?0x291f34:0x644445);
            s.dot(u+8-i/12,y-i,0xae7650);
        }
        x+=15*dir; y-=72;
        for(int a=-1;a<=1;a+=2) for (int b=-1;b<=1;b++) {
            int w=34-8*b;
            for (int j=0;j<w;j++) {
                int px=x+a*j,py=y-j*(2+b)/2+j*j/24;
                int h=j*(w-j)/47;
                if(j>20) py+=(tick/3+j/8)%2;
                s.box(px,py,1,h+1,0x16293a);
                if(j%4) s.box(px,py+h,1,h/2+1,0x192d39);
                s.dot(px,py,0x62764c);
            }
        }
    }
    static void landscape(Screen s,const Camp &camp,int tick) {
        // Zenith, upper haze, horizon, ridge, foreground, ground, highlight.
        static constexpr Color colors[][7]={
            {0x1a305c,0x9a93b4,0xffd39d,0x7977a3,0x284454,0x375a42,0xb2c773},
            {0x302366,0xdd7283,0xffd388,0xb06a77,0x413359,0xab6950,0xf9cd84},
            {0x121549,0x4669a1,0xa7efef,0x5d75ab,0x262f64,0x6279ac,0xcdeeff},
            {0x432349,0xc45f53,0xffdc90,0xa0524c,0x552f43,0x995440,0xeeb663},
            {0x080c24,0x1c2351,0x478ba2,0x244273,0x0f1533,0x26355a,0x588c95}
        };
        int terrain=camp.terrain;
        const auto &p=colors[terrain];
        int seed=int(fold(camp.id)%997u);
        const int sun=258+seed%79;
        const int horizon=97;
        for(int y=0;y<horizon;y++) {
            Color c=y<51 ? Screen::tint(p[0],p[1],unsigned(y*5)) :
                Screen::tint(p[1],p[2],unsigned((y-51)*5));
            s.box(0,y,400,1,c);
            if(terrain!=4 && y>26) {
                int r=(y-26)*2;
                s.box(sun-r,y,2*r,1,Screen::tint(c,p[2],65));
            }
        }
        for(int i=0;i<74;i++) {
            const int x=(i*237+seed)%400,y=(i*73+seed*13)%52;
            if ((tick+i)%37==0) s.sparkle(x,y,1,ivory);
            else s.dot(x,y,(i%4)?0xb7b2ce:ivory);
        }
        if (terrain!=4) {
            Color light=terrain==2?0xe4ffff:0xfff2b7;
            ellipse(s,sun,59,18,18,Screen::tint(light,p[1],87));
            ellipse(s,sun,59,15,15,light);
            for(int i=0;i<18;i++) {
                int x=(i*149+seed+tick/5)%490-45, y=24+i*19%51;
                Color c=Screen::tint(p[1],p[2],unsigned(y*2));
                for (int k=0;k<5;k++) {
                    int h=1+(i*11+k*3)%7;
                    ellipse(s,x+k*9,y-h,9+k*2,h,c);
                }
                s.box(x-6,y,68,1,Screen::tint(c,p[2],146));
                s.box(x+17,y+3,24,1,c);
            }
            for(int j=0;j<5;j++) {
                int x=(seed+129+j*14+tick)%470-38,y=44+j*5%13;
                int wing=(tick+j)%4<2 ? 2:1;
                stroke(s,x,y,x+3,y-wing,p[4]);stroke(s,x,y,x-3,y-wing,p[4]);
            }
        }
        for(int layer=0;layer<2;layer++) for(int x=0;x<400;x++) {
            int t=x+seed+layer*198;
            int rise=absdiff(t%106,53)/2+absdiff(t%57,28)/3+absdiff(t%19,9)/3;
            if(terrain==3 && rise>19) rise=19+rise/6;
            int y=92+layer*11-rise;
            Color shade=layer?Screen::tint(p[3],p[4],143):p[3];
            s.box(x,y,1,127-y,shade);
            if((t%106)<53) s.box(x,y,1,(rise*2)/5+1,Screen::tint(shade,p[2],39));
            if(terrain==2) s.box(x,y,1,2+(rise>20?5:0)+(t*17)%4,0xc9ddf3);
        }
        if(terrain==1) {
            int base=camp.lo<=10 ? 169:96;
            // A masonry harbor wall, crenellations and towers.
            s.box(base-73,79,119,19,p[4]);
            for(int i=-72;i<45;i+=5) s.box(base+i,76,3,5,p[4]);
            tower(s,base-52,97,29,p[4],tick,false);
            tower(s,base-20,97,47,p[4],tick,true);
            tower(s,base+28,97,30,p[4],tick,false);
            for(int j=0;j<30;++j) {
                Color water=Screen::tint(0x4c587d,0x254a62,unsigned(j*8));
                s.box(0,97+j,400,1,water);
                s.box(sun-5-(j*7)%23,97+j,9+(j*13)%36,1,j%3 ? 0xda8978:0xffdb93);
            }
            for(int i=0;i<112;i++)
                s.box((i*223+tick/(1+i%4))%400,98+i*17%28,2+i%13,1,i%8?0x7790ac:0xffd79c);
            int a=246+seed%99;
            s.box(a,75,1,28,p[4]);
            for(int j=0;j<19;j++) s.box(a-j/2-1,78+j,j/2+1,1,0xefe1be);
            for(int j=0;j<4;j++) s.box(a-14+j,100+j,28-2*j,1,p[4]);
            palm(s,-4,145,1,tick); palm(s,395,145,-1,tick);
        } else if(terrain==4) {
            for(int x=0;x<400;x++) {
                int t=seed+x;
                int h=16+absdiff(t%105,52)/2+absdiff(t%27,13);
                s.box(x,0,1,h,0x13193a);
                s.box(x,0,1,h*2/3,0x0a122b);
                s.box(x,99+absdiff(t%79,39)/3,1,28,p[4]);
            }
            for(int i=0;i<7;i++) {
                int x=18+i*71;
                s.box(x,16,14,103,p[4]);s.box(x+2,20,2,94,p[3]);
                for(int y=28;y<113;y+=15) s.box(x-2,y,18,3,0x131c3e);
                s.gemMark(x+8,73,9,0x8effff,0x35acbd);
            }
        } else {
            bool snow=terrain==2;
            int a=105+seed%82;
            if (terrain==3 || snow) {
                for(int i=-3;i<=3;i++) {
                    const int x=a+28*i;
                    s.box(x,72,7,52,p[4]);
                    s.box(x+1,72,1,44,p[3]);
                    if (i==3) {
                        s.box(x-1,68,9,7,p[4]);
                        break;
                    }
                    s.box(x-1,68,30,7,p[4]);
                    for(int j=0;j<=8;j++) {
                        s.box(x+6,74+j,9-j,1,p[4]); s.box(x+19+j,74+j,10-j,1,p[4]);
                    }
                }
            }
            tower(s,a,121,snow?79:59,p[4],tick,true);
            tower(s,a-31,121,45,p[4],tick,false);
            tower(s,a+26,121,55,p[4],tick,true);
            for(int x=0;x<400;x++) {
                int y=116-absdiff((x+seed)%135,67)/4;
                s.box(x,y,1,129-y,p[4]);
            }
            if (terrain!=3) for(int i=0;i<28;i++) {
                int x=(i*157+seed)%400, h=14+(i*33)%34;
                if (absdiff(x,a)<42) h/=2;
                for(int j=0;j<h;j++) {
                    int r=j/6+j%9/3;
                    s.box(x-r,123-h+j,r*2+1,1,i%2?0x102b36:0x1c3649);
                    if(snow && (j%9)==1) s.box(x-r,123-h+j,2*r+1,1,0x87afd9);
                }
            }
        }
        s.box(0,127,400,35,p[5]);
        for(int j=0;j<8;j++) s.box(0,127+j,400,1,Screen::tint(p[6],p[5],unsigned(j*31)));
        for(int i=0;i<201;i++) {
            int x=(i*91+seed)%400,y=128+i*17%32;
            s.box(x,y,1+i%7,1,i%2?p[6]:p[4]);
            if (terrain==0 && i%4==0) stroke(s,x,y,x-3,y-6,p[4]);
        }
        for(int i=0;i<70;i++) {
            int x=(i*97+seed)%400,h=3+i*23%8;
            s.box(x,162-h,7,h,p[4]);
            if(i%2) stroke(s,x,161,x+4,156-h,p[4]);
        }
        if(terrain==2 || terrain==4 || terrain==0) for(int i=0;i<41;i++) {
            int x=(i*193+tick/3)%400,y=(i*63+(terrain==2?tick*2:1200-tick/4))%119;
            s.dot(x,y,terrain==2?ivory:gold);
        }
    }
    static void gem(Screen s,int x,int y,int size,int phase) {
        s.gemMark(x,y,size,0xbbfdff,0x297de8);
        s.sparkle(x-size/4,y-size/3,phase%7<2?3:1,ivory);
    }
    static void unit(Screen s,int x,int y,int role,int tick,int attack) {
        // Two-pixel tiles, hand-painted silhouettes and six sets of regalia.
        static constexpr const char *crowns[][8]={
            {"   ###","  #ggf####","  #gf#ssshh##","   #sshhhhhss#","  #shhssssooss#","  #ossgggggggg#","  #soogbhhhbbb#","  #sso#bbfbbf#"},
            {"     #  ##","    #b##bb## #","   #bhbbbbbb#b#","  #bbbhbbbhbbb#","   #bbbhbbbbb#","  #ffgffggffff#","##ff##bbbbbbb#","ff##bb#bbfbbf#"},
            {"     ######","    #hhhhhhs#","   #hhhhhhshs#","  #hshhhhshhhs#","  #hsshshhsshh#","  #hhsfhhfhhff#","  #hshfbbbhbbb#","  #shs#bbfbbf#"},
            {"      #####","     #ffo##","    #fffo#","    #ffffo#","   #fgffffo#","   #gggggggg#"," ##foooffffff###","#ggggggggggggggg#"},
            {" ##       ##"," #h#   ###ff#"," #hh###fffffo#","  #hsfffffoooo#","  #fghfffoofff#","  #ofggggggggo#"," #ooofhhfffffff#","  #bbf#bbfbbf#"},
            {"        ###","     ###gff#","    #ffggffo#","   #fohfffffo#","   #fooffffoo#","  #ffggggggggf#","  #ooofbbbhbb#","  #obo#bbfbbf#"}
        };
        static constexpr const char *body[]={
            "  #oobbappppp#","  #obpbaap#pp#","   #bbbaap#pp#","    #bbaappp#",
            "   #ffggggg##","  #hssfooogff#","  #ssogoofgof##"," #ffoo#fgfg#hsp#",
            " #oooa#gggg##ap#"," #foph#oogo# ##"," #ooppffgfof#"," #ooffffgfoo#",
            "#oooggooooogg#"," ###bb#  #bb#","   #oo#  #ooo#","   ####  #####"
        };
        static constexpr Color cloak[]={0xc84648,0xdc4940,0xbd3847,0x684699,0xbb2331,0x28835f};
        static constexpr Color hair[]={0x764438,0x56342e,0xba8945,0x2e2342,0x9e512a,0xbb7d4b};
        static constexpr int styles[]={0,1,2,3,4,5,0,0,5,4,5,0,5,0,3,3,4,1,4,3,0,3};
        const int k=styles[role-1];
        const Color fabric=k==2?0xf1ecdb:cloak[k],shade=Screen::tint(fabric,0x11122f,151);
        ellipse(s,x,y,18,4,0x151932);
        x+=attack==1?8:(attack==2?4:0);
        y-=tick%7<3?1:0;
        for(int j=0;j<24;j++) {
            const char *row=j<8?crowns[k][j]:body[j-8];
            const int yy=y-47+j*2, xx=x-16+(j<13 && attack==1?2:0);
            for (int i=0;row[i];i++) {
                Color c;
                switch(row[i]) {
                    case ' ':continue;
                    case 'f':c=(j<8?cloak[k]:fabric);break;
                    case 'o':c=shade;break;
                    case 'b':c=hair[k];break;
                    case 'g':c=(k==2 && j>=15)?0xc33f56:0xffcc65;break;
                    case 'a':c=0xd07959;break;
                    case 'p':c=0xffdba0;break;
                    case 's':c=0x88a6c3;break;
                    case 'h':c=0xf5fdff;break;
                    default:c=0x110e23;
                }
                if (k==3 && j>=8 && j<=11 && i>4 && i<13) c=(j==9||j==10)&&(i==8||i==11)?gold:ink;
                s.box(xx+2*i,yy,2,2,c);
            }
        }
        if (k==0) {
            for (int j=0;j<17;j++) {
                int w=7-(j<4?(4-j)/2:j>10?(j-10):0);
                s.box(x-10-w,y-21+j,2*w+1,1,ink);
                if (w>1) s.box(x-9-w,y-21+j,2*w-1,1,gold);
                if (j>2 && j<14 && w>2) s.box(x-8-w,y-21+j,2*w-3,1,0x844156);
            }
            s.box(x-11,y-18,2,10,gold);s.box(x-14,y-15,8,2,gold);
        }
        if (k==2 || k==3) {
            int dx=attack?7:0;
            stroke(s,x+14,y-4,x+15+dx,y-35,ink);
            stroke(s,x+15,y-4,x+16+dx,y-35,gold);
            stroke(s,x+16,y-4,x+17+dx,y-35,0x774741);
            s.gemMark(x+16+dx,y-37,7,k==2?ivory:0xe1a8ff,k==2?0x4ebccb:0x8430db);
            if (tick%6==1 || attack) s.sparkle(x+15+dx,y-39,4,ivory);
        } else if (k==1) {
            s.box(x+14,y-21,6,7,ink);s.box(x+15,y-20,4,5,0xe6a16b);
            s.box(x+14,y-16,6,2,gold);
        } else {
            const int ax=x+15,ay=y-19;
            int dx=attack?20:6,dy=attack?4:18;
            if(k==5) { dx=dx*2/3;dy=dy*2/3; }
            for(int j=-2;j<=2;j++) {
                Color shadeEdge=absdiff(j,0)==2?ink:j<0?0x7ba0d4:ivory;
                int u=attack?0:j,v=attack?j:0;
                stroke(s,ax+u,ay+v,ax+dx+u,ay-dy+v,shadeEdge);
            }
            if(attack) s.box(ax,ay-4,2,10,gold);
            else s.box(ax-4,ay-2,10,2,gold);
            if(tick%10==0) s.sparkle(ax+dx,ay-dy,3,ivory);
        }
    }
    static void enemySprite(Screen s,int kind,int tick) {
        constexpr Color skin[]={0xbb835a,0xea9244,0x65a150,0xd34b46,0x5994b2,0x91b555,0x9361c4,0x985942};
        const int leap=tick%8<4?tick%4:7-tick%8;
        const int x=324-(tick%16==8?11:0), y=134-leap-((kind==1 || kind==6)?9+leap*2:0);
        const Color c=skin[kind], light=Screen::tint(c,0xffefac,125),dark=Screen::tint(c,ink,133);
        ellipse(s,324,149,26-leap,4,0x171931);
        auto oval=[&](int a,int b,int w,int h,Color col) {
            ellipse(s,x+a,y+b,w,h,ink);
            ellipse(s,x+a,y+b,w-1,h-1,Screen::tint(col,ink,109));
            ellipse(s,x+a,y+b-h/5,w-2,h-2-h/5,col);
            if(h>4) ellipse(s,x+a-w/4,y+b-h/2,w/3,h/5,Screen::tint(col,ivory,94));
        };
        auto eye=[&](int a,int b) {
            ellipse(s,x+a,y+b,4,5,ink);s.box(x+a-2,y+b-2,2,3,ivory);
            s.box(x+a,y+b+2,2,2,0xeb7341);
        };
        if (kind==0) {
            oval(20,-4,8,8,ivory);
            oval(4,-1,19,15,c);
            oval(7,4,11,10,light);
            for (int i=0;i<2;i++) {
                int ex=-16+i*10;
                oval(ex,-25,5,16,c);ellipse(s,x+ex,y-25,2,12,0xe0988f);
                oval(-13+i*17,13,8,4,0xffdb9d);
            }
            oval(-14,-6,14,13,c);
            ellipse(s,x-19,y,9,5,0xffdfa2);
            eye(-17,-9);ellipse(s,x-27,y-3,3,2,ink);
        } else if(kind==1) {
            for(int i=0;i<2;i++) oval(4+i*11,-18+leap*4,9+i*3,14,0x98c7e2);
            stroke(s,x+13,y,x+31,y+8,ink);
            oval(6,0,19,12,c);
            for(int i=-2;i<18;i+=8) for(int j=-8;j<10;j++)
                s.box(x+i+j/3,y+j,4,1,0x482641);
            oval(-12,-4,13,12,c);eye(-15,-6);
            oval(-21,2,5,4,gold);
        } else if(kind==2) {
            for(int j=0;j<29;j++) {
                s.box(x+9+j,y-j/2,2,15-j/2,ink);
                s.box(x+9+j,y-j/2+1,2,13-j/2,c);
            }
            for(int i=-13;i<19;i+=6) for(int j=0;j<10;j++) s.box(x+i-j/2,y-20+j,2+j,1,light);
            oval(0,0,18,13,c);oval(-12,11,9,5,c);oval(11,11,9,5,c);
            oval(-16,-7,14,12,c);oval(-23,-2,10,6,light);
            eye(-16,-10); s.box(x-31,y-2,9,2,ink);
        } else if(kind==3) {
            for(int a=-1;a<=1;a+=2) {
                for(int i=0;i<3;i++) oval(a*(13+4*i),13-i*3,8,4,c);
                oval(a*22,-1,6,11,c); oval(a*28,-11+leap,9,10,c);
                oval(a*22,-17+leap,5,7,light);
            }
            oval(0,0,19,15,c);oval(0,6,13,6,light);
            eye(-8,-9);eye(3,-9);s.box(x-9,y+5,10,2,ink);
        } else if(kind==4) {
            for (int j=4;j>=0;j--) {
                int a=j*9-12,b=6-(4-j)*(4-j)-((tick+j)%5);
                oval(a,b,10,11,c);oval(a-1,b+8,6,4,light);
            }
            oval(-15,-11,13,13,c);eye(-19,-14);
            oval(-24,-5,8,5,0xefd387);
            stroke(s,x-14,y-21,x-7,y-32,ink);oval(-7,-32,4,4,light);
        } else if(kind==5) {
            oval(-9,11,9,5,dark);oval(9,11,9,5,dark);
            oval(0,-3,16,17,c);ellipse(s,x,y+2,11,8,light);
            oval(-10,-21,15,7,c);oval(11,-24,13,9,c);oval(0,-18,8,7,0xe6a03a);
            eye(-9,-5);eye(2,-5);oval(-5,3,4,3,dark);
        } else if(kind==6) {
            for(int i=-2;i<=2;i++) gem(s,x+i*13,y-19+i*i*6,10,tick+i+3);
            oval(0,-1,17,16,c);oval(-4,-1,12,10,light);eye(-9,-2);
            for(int i=-1;i<=1;i++) s.gemMark(x+i*10,y+13,9,0xd6c6ff,0x545aca);
        } else {
            oval(-10,11,8,5,dark);oval(9,11,8,5,dark);
            oval(0,-2,15,14,c);oval(-4,-15,16,13,0xa7af76);
            oval(-22,-16,5,8,0x859061);oval(12,-16,5,8,0x859061);
            eye(-12,-16);eye(-2,-16);oval(-8,-8,7,5,light);
            s.box(x-25,y-26,4,38,0x62383a);s.box(x-24,y-26,1,38,gold);
            oval(-26,-29,10,8,0x96b4cb);
        }
    }
    void top(Screen s,const Card *c,int64_t now) const {
        s.box(0,0,400,240,ink);
        const auto &where=camp(c);
        int tick=int((now>0 ? now/160 : 0)%4096);
        const auto r=report(now);
        const bool away=data.size!=0, combat=away && !r.done;
        landscape(s,where,tick);
        char buf[84];
        s.panel(6,4,388,32,0x0d1b38,0x9095b1);
        gem(s,20,19,11,tick);
        if (strlen(where.title)<20) s.text(33,13,where.title,ivory,2,232);
        else s.text(33,16,where.title,ivory,1,232);
        s.box(269,10,1,20,0x847051);
        s.center(332,10,"VENTURES",gold);
        snprintf(buf,sizeof buf,"LV %d-%d  %s",where.lo,where.hi,where.solo?"SOLO":"PARTY");
        s.center(332,22,buf,mint);
        int actor=0;
        const int total=away?data.size:num(c);
        for (int i=0;i<(away ? data.size : count(c));i++) {
            if (!away && !(flags(c)&(1<<i))) continue;
            const int x=30+41*actor+(6-total)*23;
            const int phase=tick%6;
            const bool striking=combat && (tick/6)%total==actor;
            unit(s,x,146+(actor%2)*7,away?data.team[i].job:member(c,i).job,tick+actor,
                striking && (phase==1 || phase==2)?phase:0);
            if (striking && phase>=1 && phase<=3) {
                int px=x+29+(289-x-29)*(phase-1)/2,py=123-(phase==2?12:0);
                stroke(s,px-12,py+3,px+2,py-1,0x7ff7fc);
                s.sparkle(px,py,4,gold);
            }
            ++actor;
        }
        if (!combat) {
            ellipse(s,319,148,38,7,ink);
            ellipse(s,319,145,36,7,0x786050);
            ellipse(s,319,143,35,7,gold);
            ellipse(s,319,143,31,6,0x2e3a75);
            ellipse(s,319,143,23,3,0x4e8fc5);
            const int bob=absdiff(tick%12,6)/2;
            s.gemMark(297,129+bob,14,0xabb3ff,0x816ddd);
            s.gemMark(340,128-bob,15,0xc2f3ff,0x6077e8);
            gem(s,319,108+bob,31,tick);
            for(int i=0;i<12;i++) {
                int age=(tick+13*i)%37;
                s.sparkle(287+(i*17)%68,141-age*2,age%13==0?3:1,i%2?ivory:mint);
            }
        } else {
            const auto &foe=venture_data::foes[r.foe];
            enemySprite(s,foe.kind,tick);
            s.panel(240,41,154,26,ink,line);
            s.center(317,46,foe.name,ivory);
            s.box(246,57,142,5,0x402740);
            s.box(246,57,r.hp*142/100,5,0xdc4860);
            s.box(246,57,r.hp*142/100,1,0xffc09b);
            if (tick%6==4) {
                stroke(s,287,135,323,99,gold);
                stroke(s,287,136,323,100,ivory);
                s.sparkle(306,116,9,ivory);
                s.sparkle(294,115,3,gold);s.sparkle(313,129,3,ivory);
            }
        }
        s.panel(8,164,384,70,navy,0x8f8779);
        if (!away) {
            s.text(20,173,where.spot,gold);
            snprintf(buf,sizeof buf,"%s  /  %d OF 6 SELECTED  /  LOWEST LV %d",real(c)?"YOUR SQUAD":"VOLUNTEERS",num(c),minimum(c));
            s.text(20,189,buf);
            snprintf(buf,sizeof buf,"BANK   %lu GIL   %lu CRYSTALS   %lu ITEMS",
                (unsigned long)data.bankGil,(unsigned long)data.bankCrystals,(unsigned long)data.bankItems);
            s.text(20,207,buf,mint);
            s.text(20,220,real(c)?"USES A COPY OF YOUR TEAM. LOCAL REWARDS ONLY.":"OPEN ME TO USE A SQUAD. LOCAL REWARDS ONLY.",blue);
        } else {
            int left=times[data.length]-r.seconds;
            if (r.done) snprintf(buf,sizeof buf,"%s   /   %d KILLS",data.recall>=0?"RECALLED":"HOME AGAIN",r.kills);
            else snprintf(buf,sizeof buf,"%02d:%02d:%02d LEFT    /    %d KILLS    /    %d CHAINS",left/3600,(left/60)%60,left%60,r.kills,r.sk);
            s.text(20,173,buf,gold);
            s.box(20,187,360,4,line);
            s.box(20,187,360*r.seconds/times[data.length],4,mint);
            snprintf(buf,sizeof buf,"%d EXP EACH BELOW CAP    %d GIL    %d CRYSTALS",r.xp,r.gil,r.crystals);
            s.text(20,199,buf);
            if (r.lastItem>=0) snprintf(buf,sizeof buf,"%d FOUND   /   %s",r.items,venture_data::loot[r.lastItem]);
            else if (r.crystals) snprintf(buf,sizeof buf,"LAST FIND   /   %s CRYSTAL",elements[r.element]);
            else snprintf(buf,sizeof buf,"%s",r.done?"JOURNAL READY":"HUNTING NEAR CAMP");
            s.text(20,216,buf,mint,1,359);
        }
    }

    static void scroll(Screen s,int y,const char *title,const char *tip) {
        s.panel(12,y,296,43,0xe8c893,0x977044);
        s.box(15,y+3,290,37,0xffebba);
        for (int x=10;x<=303;x+=293) {
            s.box(x,y-2,7,47,0x8d623b);
            s.box(x+2,y-1,2,45,0xe0ad6a);
            s.box(x-1,y-2,9,3,gold);
            s.box(x-1,y+42,9,3,gold);
        }
        s.center(160,y+9,title,0x442b29);
        s.center(160,y+25,tip,0x624938);
    }
    void bottom(Screen s,const Card *c,int64_t now) const {
        s.box(0,48,320,192,ink);
        char buf[84];
        const char *hint="";
        if (page==Page::Party) {
            const int first=partyTag==tag(c) ? (cursor/6)*6 : 0;
            for (int i=first;i<first+6 && i<count(c);i++) {
                int x=7+155*(i%2), y=50+(i-first)/2*41;
                auto m=member(c,i);
                bool on=flags(c)&(1<<i);
                s.panel(x,y,150,36,on?focus:navy,(i==cursor)?gold:(on?mint:line));
                if (on) gem(s,x+12,y+18,10,1);
                else s.text(x+10,y+14,"+",blue);
                s.text(x+24,y+7,name(c,i),on?mint:ivory,1,120);
                snprintf(buf,sizeof buf,"%s   LV %d",job(m.job),m.level);
                s.text(x+24,y+21,buf,blue);
            }
            if (real(c)) snprintf(buf,sizeof buf,"Y  PAGE %d/%d",first/6+1,(count(c)+5)/6);
            else snprintf(buf,sizeof buf,"Y  LV %d",volunteersLevel);
            s.button(7,174,122,42,buf);
            s.button(135,174,178,42,"X   PICK A CAMP",num(c)>0);
            hint=message ? "PICK UP TO SIX MATES" : "A   TOGGLE MATE      B   CLEAR";
        } else if (page==Page::Route) {
            int index=0, total=routes(minimum(c),route,index);
            snprintf(buf,sizeof buf,"<    %s    >",camp(c).title);
            s.button(7,51,306,45,buf,true);
            snprintf(buf,sizeof buf,"<    %s    >",durations[duration]);
            s.button(7,104,306,45,buf);
            s.button(7,158,116,58,"B  PARTY");
            s.button(130,158,183,58,"A  REVIEW",true);
            snprintf(buf,sizeof buf,"CAMP %d/%d     LEFT/RIGHT     UP/DOWN TIME",route+1,total);
            s.center(160,226,buf,blue);
            return;
        } else if (page==Page::Confirm || page==Page::Recall) {
            bool back=page==Page::Recall;
            scroll(s,58,back ? "RECALL YOUR PARTY?" : "DEPART FOR CAMP?",back?"KEEP COMPLETED BATTLES ONLY":durations[duration]);
            s.center(160,119,"LOCAL JOURNAL ONLY",mint);
            s.center(160,135,"REWARDS STAY ON THIS SYSTEM",blue);
            s.button(7,158,133,58,"B  BACK");
            s.button(148,158,165,58,back ? "A  RECALL" : "A  SEND",true);
            hint="NO CHANGES TO HUB OR ARMORY";
        } else {
            auto r=report(now);
            if (r.done) {
                scroll(s,52,"VENTURE REPORT","START LEVEL   /   RETURN LEVEL");
                for (int i=0;i<data.size;i++) {
                    const Entry &m=data.team[i];
                    snprintf(buf,sizeof buf,"%s    %d  >  %d",job(m.job),m.level,leveled(m,r.xp).level);
                    s.text(29+149*(i%2),107+i/2*19,buf,m.level==75?gold:ivory);
                }
                s.button(7,169,306,47,"A    COLLECT LOCAL REWARDS",true);
                hint="LEVEL 75 CAP    /    LOCAL ONLY";
            } else {
                const char *label=data.chain ? chains[data.seed%6] :
                    r.hp<=55 ? "SKILLCHAIN WINDOW" : "THE PARTY IS ATTACKING";
                scroll(s,52,label,data.chain ? "CHAIN RECORDED" : "X AT 55% HP OR LESS");
                snprintf(buf,sizeof buf,"%d MATES   /   %d OF %d BATTLES",data.size,r.kills,r.planned);
                s.center(160,114,buf,ivory);
                s.center(160,139,now<data.start ? "CHECK SYSTEM CLOCK" : "RESUMES AUTOMATICALLY FROM SD",blue);
                s.button(7,169,107,47,"B  RECALL");
                s.button(120,169,193,47,data.chain ? "CHAIN COMPLETE" : "X  SKILLCHAIN",!data.chain && r.hp<=55);
                hint="ONE MANUAL CHAIN PER VENTURE";
            }
        }
        s.center(160,226,diskError ? "SD SAVE FAILED / CHECK CARD" : hint,diskError?rose:blue);
    }
};
} // namespace xifo
