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

    // Low-resolution, original faceted crystals and twilight landscapes.
    static void gem(Screen s,int x,int y,int size,int phase) {
        for (int d=-size;d<=size;d++) {
            const int a=d<0 ? -d : d;
            int r=(size-a)*3/5;
            if (r>size/3) r=size/3;
            for (int i=-r;i<=r;i++) {
                Color color=(i<-r/2 ? 0x70c7ff : i<=0 ? 0x298eda : i<r/2 ? 0x2152ba : 0x86dafd);
                if (d<-size/3 && i<=0) color=0xcfffff;
                if ((d-i+size+phase)%27==0) color=ivory;
                if (i==0 || i==r || i==-r) color=mint;
                s.dot(x+i,y+d,color);
            }
        }
    }
    static void landscape(Screen s,int terrain,int time) {
        static constexpr Color palette[][4]={
            {0x102855,0xea9670,0x42607b,0x102f3b},{0x203763,0xffbb7d,0x657985,0x14495d},
            {0x15264d,0x78d5ff,0x5484b7,0x263974},{0x59274c,0xffb263,0xac5a42,0x47293d},
            {0x070b1b,0x355f9a,0x223561,0x101a34}
        };
        auto p=palette[terrain];
        for (int y=0;y<126;y++) {
            Color rgb=0;
            for (int k=0;k<24;k+=8)
                rgb|=(( ((p[0]>>k)&255)*(126-y)+((p[1]>>k)&255)*y )/126)<<k;
            s.box(0,y,400,1,rgb);
        }
        for (int i=0;i<66;i++) s.dot((i*173+12)%400,(i*37+i*i)%94,
            (i+time)%7 ? 0xbadff5 : ivory);
        s.moonDisk(292,54,47);
        for (int x=0;x<400;x++) {
            int h=absdiff(x%94,47)/2+absdiff((x+23)%62,31)/3;
            int b=absdiff((x+7)%156,78)/2+absdiff(x%22,11)/3;
            s.box(x,102-h,1,54+h,p[2]);
            if (terrain==2) s.box(x,102-h,1,3+h/6,0xceeffe);
            if (terrain==4) s.box(x,0,1,(x%41)/3+7,p[3]);
            if (terrain==1) b=4;
            s.box(x,132-b,1,24+b,p[3]);
        }
        if (terrain==0) for (int i=0;i<18;i++) {
            int x=(i*71+15)%400, h=18+(i*33)%32;
            for (int j=0;j<h;j++) {
                int r=j/6+j%8/3;
                s.box(x-r,133-h+j,r*2+1,1,0x0e2639);
            }
        }
        if (terrain==1) for (int j=0;j<18;j++)
            s.box(245+(j*13+time%26)%96,130+j,2+(j%9),1,0x95d6df);
        s.box(0,151,400,4,0x907c67);
        s.box(0,155,400,4,0x504250);
        for (int i=0;i<14;++i) s.box(6+i*31,152,12,1,gold);
    }
    static int absdiff(int a,int b) { return a>b ? a-b : b-a; }
    static void enemySprite(Screen s,int kind,int tick) {
        // Eight original silhouettes, keyed to the camp's encounter families.
        constexpr Color body[]={0xc6a382,0xefad5f,0x7daf63,0xd46c57,0x69a0c9,0x9cbe5a,0x957cc9,0x9f634a};
        const int lift=tick%6<3 ? 1 : 0;
        const int x=325-((tick%11==3)?5:0), y=137-lift-((kind==1 || kind==6)?8+lift*2:0);
        const Color c=body[kind], pale=0xffe5bc;
        s.box(307,149,38,3,0x111626);
        auto oval=[&](int a,int b,int w,int h,Color col) {
            for (int row=-h;row<=h;row++) {
                int half=w;
                while (half>0 && (half*half*h*h+row*row*w*w)>w*w*h*h) --half;
                s.box(x+a-half,y+b+row,2*half+1,1,col);
            }
        };
        if (kind==0) {
            oval(17,-5,5,6,ivory);
            for (int i=0;i<2;i++) {
                oval(-12+i*7,-21,3,10,c); oval(-12+i*7,-20,1,8,0xe58e85);
                oval(-10+i*18,11,6,3,pale);
            }
        } else if (kind==1) {
            for (int a=-1;a<=1;a+=2) oval(a*13,-11+lift*5,9,9,0xd0e9fe);
            oval(7,8,6,4,0x532d35);
        } else if (kind==2) {
            for (int i=0;i<20;i++) s.box(x+10+i,y-i/2,2,10-i/2,c);
            for (int i=-6;i<12;i+=6) s.box(x+i,y-12,3,7,0xcee085);
            oval(-5,11,7,3,c); oval(9,11,6,3,c);
        } else if (kind==3) {
            for (int a=-1;a<=1;a+=2) {
                for (int i=0;i<3;i++) oval(a*(13+2*i),12-i*3,6,2,c);
                oval(a*18,-5,5,9,c); oval(a*24,-10,5,6,0xf99c72);
            }
        } else if (kind==4) {
            for (int k=0;k<4;k++) {
                oval(20-k*5,8-k*3+lift*(k%2),7,6,navy);
                oval(20-k*5,8-k*3+lift*(k%2),6,5,c);
            }
        } else if (kind==5) {
            oval(-10,-15,9,5,0x769449); oval(5,-17,10,7,0x899e4a);
            oval(-3,-12,8,4,0xe6b25a);
            oval(6,11,6,3,c); oval(-6,11,6,3,c);
        } else if (kind==6) {
            for (int k=0;k<4;k++) gem(s,x+18-k*13,y-9-lift*3,6,tick);
        } else {
            s.box(x-12,y+3,8,10,ink); s.box(x+5,y+3,8,10,ink);
            oval(9,-13,8,7,c); s.box(x-20,y-24,3,36,0x683e2e);
            s.box(x-25,y-25,9,8,0xb4d6db);
        }
        oval(2,0,14,11,ink); oval(2,0,13,10,c);
        oval(-11,-5,10,9,ink); oval(-11,-5,9,8,c);
        oval(-12,0,8,4,pale); oval(-19,-2,3,2,ink);
        s.box(x-15,y-8,4,5,ink); s.dot(x-14,y-8,ivory);
        if (kind==6) gem(s,x+5,y,8,tick);
        else if (kind==1) for (int i=2;i<12;i+=6) s.box(x+i,y-8,3,15,0x5e3939);
        else s.box(x+1,y-7,7,2,pale);
    }
    static void unit(Screen s,int x,int y,int role,bool attack) {
        static constexpr Color cloaks[]={0xb6645c,0x4487a2,0x55a59d,0x8670b8,0xa98a4d,0x627eac};
        auto fill=cloaks[(role-1)%6];
        s.box(x-9,y-1,21,3,0x121624);
        s.box(x-6,y-7,4,7,0x332538); s.box(x+2,y-7,4,7,0x332538);
        s.box(x-8,y-19,16,14,ink);
        s.box(x-7,y-18,14,12,fill);
        s.box(x-7,y-11,14,2,gold);
        s.box(x-6,y-28,12,10,0x372335); s.box(x-4,y-25,10,7,0xffc18b);
        s.box(x+2,y-24,2,3,ink);
        int style=(role-1)%6;
        if (style==0) {
            s.box(x-6,y-31,11,4,0xbad5e6); s.box(x-6,y-28,3,7,0xd5f0ff);
            s.box(x-10,y-16,8,11,0xe9b566); s.box(x-9,y-15,6,8,0x92472a);
        } else if (style==1) {
            s.box(x-8,y-28,15,2,rose); s.box(x-12,y-26,7,2,rose); s.box(x-8,y-30,9,2,ink);
        } else if (style==2) {
            s.box(x-7,y-31,12,6,ivory); s.box(x-7,y-28,3,9,ivory);
            s.box(x-8,y-14,14,6,ivory); s.box(x-8,y-9,14,2,rose);
        } else if (style==3) {
            for (int j=0;j<11;j++) s.box(x-5-j/2,y-37+j,j+4,1,0x463462);
            s.box(x-11,y-28,20,3,gold);
        } else if (style==4) {
            s.box(x-9,y-33,14,5,0xab3840); s.box(x-9,y-29,17,3,0xef6453);
            s.box(x-11,y-35,5,7,ivory);
        } else {
            s.box(x-8,y-31,13,5,0x377851); s.box(x-5,y-21,11,3,0x244a30);
        }
        s.box(x-9,y-28,3,7,fill);
        s.box(x+6,y-16,5,4,0xffc18b);
        if (style==2 || style==3) {
            s.box(x+10,y-27,2,25,0xe3ad6e);
            gem(s,x+11,y-30,6,attack?4:0);
        } else if (style==1) {
            s.box(x+8,y-(attack?17:21),6,6,0xcd713f);
            s.box(x+8,y-(attack?17:21),6,2,0xfedb8a);
        } else if (attack) {
            s.box(x+10,y-17,2,7,gold);
            s.box(x+12,y-14,18,2,ivory);
        } else {
            s.box(x+10,y-17,2,15,gold);
            s.box(x+8,y-19,6,2,gold);
            s.box(x+10,y-34,2,15,ivory);
        }
    }
    void top(Screen s,const Card *c,int64_t now) const {
        s.sky();
        const auto &where=camp(c);
        int tick=int((now>0 ? now/200 : 0)%4096);
        const auto r=report(now);
        const bool away=data.size!=0;
        landscape(s,where.terrain,tick);
        s.panel(8,7,255,58,0x102138,0x7995a8);
        s.box(16,14,2,42,gold);
        s.text(25,16,"VENTURES    /    LOCAL JOURNAL",gold);
        if (strlen(where.title)<20) s.text(25,30,where.title,ivory,2,230);
        else s.text(25,34,where.title,ivory);
        char buf[84];
        snprintf(buf,sizeof buf,"LV %d-%d    %s",where.lo,where.hi,where.solo?"SOLO HUNT":"PARTY CAMP");
        s.text(25,50,buf,mint);
        int actor=0;
        for (int i=0;i<(away ? data.size : count(c));i++) {
            if (!away && !(flags(c)&(1<<i))) continue;
            const int x=34+37*actor;
            bool attack=away && !r.done && (tick+actor*3)%11==0;
            unit(s,x+(attack?7:0),149-((tick+actor)%6<2?1:0),away?data.team[i].job:member(c,i).job,attack);
            ++actor;
        }
        if (!away || r.done) {
            gem(s,324,122+(tick%10<5 ? 1 : -1),28,tick);
            gem(s,296,138,14,tick); gem(s,343,140,12,tick+3);
        }
        if (away && !r.done) {
            const auto &foe=venture_data::foes[r.foe];
            enemySprite(s,foe.kind,tick);
            s.panel(222,72,171,27,ink,line);
            s.center(307,78,foe.name,ivory);
            s.box(232,90,150,4,0x413152);
            s.box(232,90,r.hp*150/100,4,rose);
            if (tick%11<3) s.text(271,109,"HIT",gold);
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
