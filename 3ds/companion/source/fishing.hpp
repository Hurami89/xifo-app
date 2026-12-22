#pragma once

// XIFO's portable fishing session. Everything here stays on the SD card.
// Game inventory, purse and server skill are deliberately untouched.
#include "pixels.hpp"
#include "fishing_data.hpp"
#include <stdio.h>
#include <math.h>
#if __has_include("fishing_art.hpp")
#include "fishing_art.hpp"
#define XIFO_FISH_ART
#endif

namespace xifo {
namespace angling {
using namespace fishdata;
inline int low(int a,int b) { return a<b?a:b; }
inline int high(int a,int b) { return a>b?a:b; }
inline int cycle(int a,int n) { return (a%n+n)%n; }

struct Journal {
    uint32_t catches[fishCount]{};
    uint16_t best[fishCount]{};
    unsigned serial=0,seed=0;
    int area=defaultZone, place=0, rod=defaultRod, baitPick=defaultBait, skill=0;
    // Storing the start and RNG seed lets the exact unfinished cast replay.
    int64_t resume=0;
    bool automatic=true;
    const Area &zone() const { return fishdata::zones[area]; }
    const Spot &spot() const { return spots[zone().first+place]; }
    const Rod &pole() const { return rods[rod]; }
    const Bait &tackle() const { return bait[baitPick]; }
    static int species(int id) {
        for(int i=0;i<fishCount;++i) if(fish[i].id==id) return i;
        return -1;
    }
    int seen() const {
        int n=0;
        for(auto value:catches) n+=value!=0;
        return n;
    }
    bool read(FILE *fp) {
        int zid=0,sid=0,rid=0,bid=0,n=0,mode=0;
        long long when=0;
        if(fscanf(fp,"XF2 %9u %8x %5d %5d %5d %5d %4d %1d %16lld %3d",
            &serial,&seed,&zid,&sid,&rid,&bid,&skill,&mode,&when,&n)!=10 ||
            serial==0 || serial>999999999 || seed==0 || when<0 ||
            skill<0 || skill>1100 || n<0 || n>255 || mode<0 || mode>1) return false;
        automatic=mode!=0;
        resume=automatic?int64_t(when):0;
        // These are stable item IDs, not indices into a specific release.
        for(int i=0;i<fishdata::zoneCount;++i) if(fishdata::zones[i].id==zid) area=i;
        for(int i=0;i<zone().count;++i) if(spots[zone().first+i].id==sid) place=i;
        for(int i=0;i<rodCount;++i) if(rods[i].id==rid) rod=i;
        for(int i=0;i<baitCount;++i) if(bait[i].id==bid) baitPick=i;
        if(zid!=zone().id || sid!=spot().id || rid!=pole().id || bid!=tackle().id) resume=0;
        for(int i=0;i<n;++i) {
            int id=0,sz=0;
            unsigned count=0;
            if(fscanf(fp," %5d %9u %5d",&id,&count,&sz)!=3 || id<1 || sz<0 ||
                sz>65535 || !count || count>999999999) return false;
            int k=species(id);
            if(k<0) continue;
            if(catches[k]) return false;
            catches[k]=count;
            best[k]=uint16_t(sz);
        }
        unsigned end=0;
        if(fscanf(fp," DONE %9u",&end)!=1 || end!=serial) return false;
        int tail=fgetc(fp);
        if(tail=='\n') tail=fgetc(fp);
        return tail==EOF && !ferror(fp);
    }
    bool write(FILE *fp,unsigned seq) const {
        if(fprintf(fp,"XF2 %u %08x %d %d %d %d %d %d %lld %d\n",seq,seed,zone().id,
            spot().id,pole().id,tackle().id,skill,int(automatic),static_cast<long long>(resume),seen())<0)
            return false;
        for(int i=0;i<fishCount;++i) if(catches[i] &&
            fprintf(fp,"%d %u %d\n",fish[i].id,unsigned(catches[i]),int(best[i]))<0) return false;
        return fprintf(fp,"DONE %u\n",seq)>0 && !ferror(fp);
    }
};

inline int weight(const Fish &f,const Bait &b,int power,int skill,const Rod &r,int rarity) {
    if(f.item) power=1;
    if(!power) return 0;
    const int rates[]={0,35,65,80};
    int hook=rates[power]-(b.lure?5:0);
    if(f.skill>skill) hook-=(f.skill-skill)/4;
    if(skill>f.skill+10) hook-=(skill-10-f.skill)*15/100;
    if(r.large!=f.large) hook-=r.large?3:5;
    return high(20,low(120,hook*rarity/1000));
}

inline int loss(const Fish &f,const Rod &r,int skill) {
    int chance=0;
    if(f.large && !r.large && f.rank>r.maxRank) chance=high(0,low(50,50+f.skill-skill));
    else if(!f.large && r.large) chance=low(90,f.skill*18/10);
    if(!f.item && skill+7<f.skill)
        chance=high(chance,skill+50<=f.skill?100:(f.skill-skill-7)*8/10);
    return chance;
}

struct Fight {
    int maxHp=0, hp=0, hit=0, heal=0, regen=0, every=0, window=0;
    void configure(const Fish &f,const Rod &r,int skill,bool crit) {
        maxHp=hp=(f.skill+36)/2*100;
        // Keep the app's evaluation order before flooring fractional damage.
        int power=int(f.diff*(r.attack/100.0)*20);
        hit=power*(crit?13:10)/10;
        heal=int((power/20.0)*(r.recovery/100.0))*(crit?7:10);
        int drift=f.large?1:0;
        if(!f.item && f.skill<=skill-12) drift-=1+(skill-12-f.skill)*2/3;
        if(!f.item && f.skill>=skill+24) drift+=1+(f.skill-skill-24)/2;
        regen=int(low(54,high(-128,drift))*REGEN_PER_SECOND);
        every=600+f.delay*80;
        window=high(550,1350-f.move*50);
    }
    void answer(bool correct,int delay) {
        hp=low(maxHp,hp+regen*(every+delay)/1000);
        hp=correct?hp-hit:low(maxHp,hp+heal);
        hp=high(0,hp);
    }
};

struct Session {
    Journal book{};
    char file[120]{};
    int64_t now=0, start=0, bite=0, deadline=0, prompt=0, resolve=0, after=0;
    unsigned rng=0;
    int hooked=-1, side=1, last=-1, size=0, gain=0, cursor=0, page=0;
    int wonSinceOpen=0;
    bool casting=false, critical=false, caught=false, log=false, diskError=false, replay=false;
    Fight fight{};
    const char *status="Choose your tackle and cast.";
    unsigned draw() {
        rng^=rng<<13; rng^=rng>>17; rng^=rng<<5;
        return rng;
    }
    int roll(int n) { return int(draw()%unsigned(n)); }
    void begin(const char *path) {
        if(!path || !*path || strlen(path)>=sizeof(file)) { diskError=true; return; }
        snprintf(file,sizeof(file),"%s",path);
        for(int slot=0;slot<2;slot++) {
            char name[128];
            snprintf(name,sizeof(name),"%s%s",file,slot?".bak":"");
            if(FILE *fp=fopen(name,"rb")) {
                Journal loaded;
                if(loaded.read(fp) && loaded.serial>book.serial) book=loaded;
                fclose(fp);
            }
        }
    }
    // Alternate copies and check the trailer on read so a lost write does
    // not replace the only good journal. No SD writes on each video frame.
    void persist() {
        if(!*file || !book.seed || book.serial>=999999999) { diskError=true; return; }
        char name[128];
        unsigned seq=book.serial+1;
        snprintf(name,sizeof(name),"%s%s",file,seq%2?"":".bak");
        FILE *fp=fopen(name,"wb");
        diskError=true;
        if(!fp) return;
        bool ok=book.write(fp,seq);
        if(!fclose(fp) && ok) { book.serial=seq; diskError=false; }
    }
    int compatible() const {
        const auto &s=book.spot();
        int n=0;
        for(int k=s.start;k<s.start+s.count;k++) {
            const Fish &f=fish[pool[k].fish];
            if(!f.item && f.power[book.baitPick]) ++n;
        }
        return n;
    }
    void change(int delta) {
        if(casting) return;
        switch(cursor) {
            case 0: book.area=cycle(book.area+delta,fishdata::zoneCount); book.place=0; break;
            case 1: book.place=cycle(book.place+delta,book.zone().count); break;
            case 2: book.rod=cycle(book.rod+delta,rodCount); break;
            case 3: book.baitPick=cycle(book.baitPick+delta,baitCount); break;
        }
        last=-1;
        caught=false;
        status=compatible()?"Ready to fish.":"Try another bait here.";
    }
    void pick() {
        const auto &s=book.spot();
        int sum=0, best=0, weights[128];
        for(int i=0;i<s.count;i++) {
            const auto &entry=pool[s.start+i];
            const auto &f=fish[entry.fish];
            weights[i]=weight(f,book.tackle(),f.power[book.baitPick],book.skill/10,
                              book.pole(),entry.rarity);
            sum+=weights[i];
            best=high(best,weights[i]);
        }
        hooked=-1;
        if(!sum || roll(1000)>=low(920,350+best*8)) return;
        int needle=roll(sum);
        for(int i=0;i<s.count;i++) if((needle-=weights[i])<0) {
            hooked=pool[s.start+i].fish;
            break;
        }
        const Fish &f=fish[hooked];
        int gap=book.skill/10-high(0,f.skill-4);
        critical=gap>=0 && roll(10000)<low(70,5+2*gap)*35;
        fight.configure(f,book.pole(),book.skill/10,critical);
    }
    void arrow(int64_t base) {
        prompt=base+fight.every;
        side=roll(2)?1:-1;
        resolve=prompt+(book.automatic?250+roll(251):fight.window);
    }
    void cast(int64_t at) {
        rng=book.seed;
        casting=true;
        start=at;
        book.resume=book.automatic?start:0;
        after=0;
        critical=false;
        caught=false;
        bite=at+int64_t(CAST_SECONDS*1000)+5000+roll(9001);
        pick();
        deadline=bite+book.pole().time*1000;
        if(hooked>=0) arrow(bite);
        status="Casting...";
    }
    void stop() {
        if(!casting) return;
        book.seed=rng;
        casting=false;
        book.resume=0;
        status="Line reeled in.";
        persist();
    }
    void skillUp(const Fish &f) {
        int level=book.skill/10,d=f.skill-level;
        if(d<=0 || d>50) return;
        int rate=high(4,int(15.9576912*exp(-(d-11)*(d-11)/50.0))+(100-level)/10-level/10);
        int tries=90-(book.zone().city?0:10)-(level<50?20-level/3:0);
        if(roll(tries)<rate) {
            gain=roll(8)==1?1+roll(low(3,1+d/5)):1;
            gain=low(gain,1100-book.skill);
            book.skill+=gain;
        }
    }
    void land() {
        const Fish &f=fish[hooked];
        ++wonSinceOpen;
        if(book.catches[hooked]<999999999) ++book.catches[hooked];
        last=hooked;
        size=f.big<=1?0:int(f.small+(f.big-f.small)*pow(roll(100000)/100000.,1.6)+0.5);
        if(size>book.best[hooked]) book.best[hooked]=uint16_t(size);
        gain=0;
        skillUp(f);
    }
    void finish(bool tired,int64_t at) {
        caught=tired && hooked>=0 && roll(100)>=loss(fish[hooked],book.pole(),book.skill/10);
        if(caught) land();
        status=hooked<0?"No bite this cast.":caught?"Landed!":tired?
            "It slipped off the hook.":"The line went slack.";
        after=at+int64_t(AFTER_SECONDS*1000);
        if(!book.automatic) {
            casting=false;
            book.seed=rng;
            persist();
        }
    }
    bool answerable() const {
        return casting && !after && hooked>=0 && now>=prompt && now<resolve && now<deadline;
    }
    void reply(bool hit,int64_t at) {
        fight.answer(hit,int(at-prompt));
        if(fight.hp<=0) finish(true,at);
        else arrow(at);
    }
    void tick(int64_t ms) {
        if(ms<=0 || ms>9999999999999999LL) return;
        if(!book.seed) book.seed=unsigned(ms)^unsigned(ms>>32)^0x3b7264a9u;
        if(!book.seed) book.seed=1;
        now=ms;
        if(!casting && !book.resume) return;
        const int64_t cap=int64_t(CATCHUP_HOURS*3600000);
        if(!casting || now<start || now-start>cap) {
            int64_t from=book.resume;
            if(!book.automatic) { stop(); return; }
            if(from>now) from=now;
            if(now-from>cap) from=now-cap;
            cast(from);
        }
        bool save=false;
        // Limit time spent on a week of catch-up, even on old hardware.
        replay=true;
        for(int step=0;casting && step<2048;step++) {
            if(after) {
                if(now<after) break;
                book.seed=rng;
                cast(after);
                save=true;
                continue;
            }
            if(now<bite) break;
            if(hooked<0) { finish(false,bite); continue; }
            if(deadline<=now && deadline<=resolve) { finish(false,deadline); continue; }
            if(now<resolve) break;
            reply(book.automatic && roll(10000)<int(AUTO_ACCURACY*10000),resolve);
        }
        replay=casting && (after?now>=after:now>=bite && (hooked<0 || now>=resolve || now>=deadline));
        if(save && !replay) persist();
    }
    void key(char k) {
        if(replay) return;
        int h=k=='L'?-1:k=='R'?1:0;
        int v=k=='U'?-1:k=='D'?1:0;
        if(log) {
            if(k=='B' || k=='X' || k=='A') log=false;
            else page=cycle(page+h+v,(fishCount+6)/7);
            return;
        }
        if(k=='X') {
            log=true;
            if(last>=0) page=last/7;
            return;
        }
        if(casting) {
            if(k=='B' || (book.automatic && k=='A')) stop();
            else if(!book.automatic && h && answerable()) reply(h==side,now);
            return;
        }
        if(k=='A' && now>0) { cast(now); persist(); }
        else if(k=='Y') { book.automatic=!book.automatic; if(book.seed) persist(); }
        else if(v) cursor=cycle(cursor+v,4);
        else if(h) change(h);
    }
    void touch(int x,int y) {
        if(x<0 || x>=320 || y<48 || y>=240 || replay) return;
        if(log) {
            if(y>=183) key(x<100?'L':x>=220?'R':'B');
            return;
        }
        if(casting) {
            if(y>=179 && y<222) key(x<120?'B':'X');
            else if(y>=88 && y<171 && !book.automatic) key(x<160?'L':'R');
            return;
        }
        if(y>=52 && y<180) {
            cursor=(y-52)/32;
            if(x<58) key('L'); else if(x>=262) key('R');
        } else if(y>=183 && y<222) key(x<101?'Y':x>=221?'X':'A');
    }
};

inline void shard(Screen s,int x,int y) {
    for(int dy=-9;dy<=9;dy++) {
        const int a=dy<0?-dy:dy;
        const int r=(9-a)*6/9;
        s.box(x-r,y+dy,r+1,1,dy<0?0xc1fffd:0x6fcaee);
        s.box(x+1,y+dy,r,1,dy<0?0x6ed3ec:0x3987c1);
        s.dot(x,y+dy,0xe1ffff);
    }
}
inline void scroll(Screen s,int x,int y,int w,int h) {
    s.box(x+3,y+2,w-6,h-4,0xe7cd98);
    for(int i=0;i<h-4;i+=3) s.box(x+3,y+2+i,w-6,1,0xedd8ae);
    for(int side=0;side<2;side++) {
        int i=side*(w-6);
        s.box(x+i+1,y+1,4,h-2,0x78512e);
        s.box(x+i+2,y+1,2,h-2,0xd29f55);
        s.box(x+i,y,6,3,0xf2d38d);
        s.box(x+i,y+h-3,6,3,0xd7a855);
    }
}
#ifdef XIFO_FISH_ART
static_assert(sizeof(lakeart::scenes)/sizeof(lakeart::scenes[0])==fishdata::zoneCount,"Refresh fishing art");
static_assert(sizeof(lakeart::sprites)/sizeof(lakeart::sprites[0])==fishCount,"Refresh fish sprites");
#endif
struct Renderer : Session {
    void landscape(Screen s) const {
        // Repaint the water directly into the native framebuffer. The animated
        // float and the line are drawn independently of the zone art.
#ifdef XIFO_FISH_ART
        const auto &pic=lakeart::scenes[book.area];
        for(int x=0;x<400;x++) {
            int u=x*pic.w/400;
            for(int y=0;y<151;y++) {
                int v=12+y*101/151;
                auto index=static_cast<unsigned char>(pic.dots[v*pic.w+u]);
                s.dot(x,32+y,pic.palette[index]);
            }
        }
#else
        for(int y=0;y<151;y++)
            s.box(0,32+y,400,1,y<77?0x1a3a62+y*0x010101:0x12324c+(151-y)*0x000101);
        s.moonDisk(285,70,book.area);
        for(int x=0;x<400;x++) {
            int h=8+cycle(x+book.area*37,124);
            if(h>70) h=140-h;
            h=h/2+5;
            s.box(x,110-h,1,h,0x28465d);
            int tree=4+cycle(x*23/15,26);
            tree=low(tree,33-tree)+cycle(x/13,7);
            s.box(x,111-tree,1,tree,0x142c40);
        }
#endif
        int frame=int((now/75)%2400);
        for(int i=0;i<27;i++) {
            int t=(frame+17*i)%52;
            if(t>28) continue;
            int x=(i*71+t/4)%396,y=123+(47*i)%59;
            s.box(x,y,1+low(t,28-t)/2,1,0x89d8ef);
        }
        if(!casting || after || replay) return;
        int drift=frame%24;
        int bob=drift<12?drift/4:(24-drift)/4;
        int progress=low(100,int((now-start)/35));
        int x=100+progress*13/10+(answerable()?side*18:0);
        int y=139+bob-(100-progress)*progress/68;
        for(int i=0;i<=x-54;i++) {
            int by=77+(y-84)*i/(x-54)+(x-54-i)*i/920;
            s.dot(54+i,by,0xf1ecd7);
        }
        for(int i=0;i<54;i++) {
            int ry=173-i*96/54;
            s.box(i,ry,3,3,0x422c23);
            s.box(i,ry,1,1,0xe4be72);
        }
        if(progress==100) {
            int r=4+frame%24;
            s.box(x-r,y+5,r/2,1,0xa5e0ed);
            s.box(x+r-r/2,y+5,r/2,1,0xa5e0ed);
        }
        s.box(x-1,y-9,3,7,0x2c293f);
        s.panel(x-4,y-6,9,11,0xff573b,0x341928);
        s.box(x-3,y-1,7,3,ivory);
        s.dot(x-2,y-4,0xffddd7);
    }
    void icon(Screen s,int k,int x,int y) const {
#ifdef XIFO_FISH_ART
        const auto &pic=lakeart::sprites[k];
        if(pic.w) {
            for(int v=0;v<pic.h;v++) for(int u=0;u<pic.w;u++) {
                auto p=pic.palette[static_cast<unsigned char>(pic.dots[v*pic.w+u])];
                if(p>>24) s.dot(x+u-pic.w/2,y+v-pic.h/2,p);
            }
            return;
        }
#else
        (void)k;
#endif
        for(int dy=-5;dy<=5;dy++) {
            int w=10-dy*dy/3;
            s.box(x-w,y+dy,w*2,1,dy<1?0x2a7e9d:0x8bbccd);
            s.box(x+11,y+dy,1+dy*dy/5,1,0x386ba1);
        }
        s.box(x-6,y-2,2,2,ink);
    }
    void journal(Screen s) const {
        char buf[64];
        s.box(0,0,400,240,ink);
        shard(s,19,16);
        s.text(36,10,"CATCH JOURNAL",gold,2);
        snprintf(buf,sizeof buf,"%d / %d FOUND",book.seen(),fishCount);
        s.text(296,13,buf,mint);
        scroll(s,8,35,384,196);
        s.text(60,47,"CATCH",0x654420);
        s.text(249,47,"COUNT",0x654420);
        s.text(319,47,"BEST",0x654420);
        s.box(24,58,352,1,0xbb945e);
        for(int i=0;i<7;i++) {
            int k=page*7+i,y=66+i*23;
            if(k>=fishCount) break;
            bool known=book.catches[k]>0;
            if(known) icon(s,k,40,y+3);
            s.text(60,y,fish[k].name,known?ink:0x816b4d);
            if(!known) { s.text(249,y,"-",0x816b4d); continue; }
            snprintf(buf,sizeof buf,"%u",unsigned(book.catches[k]));
            s.text(249,y,buf,ink);
            if(book.best[k]) {
                snprintf(buf,sizeof buf,"%d ILM",int(book.best[k]));
                s.text(319,y,buf,ink);
            } else s.text(319,y,"-",ink);
        }
    }
    void top(Screen s) const {
        if(log) { journal(s); return; }
        char b[96];
        s.wash(0,0,400,31,0x223963,0x0b1434);
        s.wash(0,184,400,56,0x1b315f,0x040e28);
        s.box(0,31,400,1,0xd2b177);
        s.box(297,4,1,22,0x867353);
        s.sparkle(297,15,2,gold);
        landscape(s);
        shard(s,16,15);
        s.text(30,7,book.zone().name,ivory);
        s.text(30,19,book.spot().name,blue);
        snprintf(b,sizeof b,"SKILL %d.%d",book.skill/10,book.skill%10);
        s.text(309,7,b,gold);
        snprintf(b,sizeof b,"%d / %d",book.seen(),fishCount);
        s.text(309,19,b,mint);
        s.box(0,183,400,1,0x947847);
        if(replay) {
            s.text(15,196,"Fishing while away...",mint,2);
            snprintf(b,sizeof b,"Landed %d    /    Catching up",wonSinceOpen);
        } else if(casting && !after && now>=bite && hooked>=0) {
            s.text(15,193,critical?"CRITICAL BITE":"FISH ON",critical?gold:mint,2);
            snprintf(b,sizeof b,"%d SEC",int((deadline-now+999)/1000));
            s.text(327,196,b,ivory);
            s.panel(14,213,372,12,navy,line);
            s.box(17,216,366*fight.hp/fight.maxHp,6,critical?gold:mint);
            return;
        } else if(casting && !after) {
            s.text(15,194,now-start<3500?"Casting...":"Waiting for a bite",mint,2);
            snprintf(b,sizeof b,"%s   /   %s",book.pole().name,book.tackle().name);
        } else if(caught && last>=0) {
            scroll(s,11,191,53,39);
            icon(s,last,37,211);
            s.text(72,193,fish[last].name,gold,2);
            snprintf(b,sizeof b,"Count %u",unsigned(book.catches[last]));
            if(book.best[last]) {
                size_t n=strlen(b);
                snprintf(b+n,sizeof b-n,"    Best %d ilms",int(book.best[last]));
            }
            if(gain) {
                size_t n=strlen(b);
                snprintf(b+n,sizeof b-n,"    Skill +0.%d",gain);
            }
            s.text(72,218,b,ivory);
            return;
        } else {
            s.text(15,194,status,ivory,2);
            snprintf(b,sizeof b,"%d species like this bait    /    SD journal",compatible());
        }
        s.text(15,218,b,blue);
    }
    void bottom(Screen s) const {
        char b[64];
        s.box(0,48,320,192,ink);
        if(log) {
            scroll(s,13,57,294,57);
            s.center(160,69,"FIELD NOTES",0x54340d,2);
            snprintf(b,sizeof b,"Page %d / %d    %d collected",page+1,(fishCount+6)/7,book.seen());
            s.center(160,94,b,ink);
            s.center(160,132,"Records are kept on this SD card.",blue);
            s.center(160,149,"Catches stay separate from Hub saves.",gold);
            s.button(9,183,89,39,"< PREV");
            s.button(103,183,114,39,"B  BACK",true);
            s.button(222,183,89,39,"NEXT >");
        } else if(casting) {
            s.center(160,60,book.automatic?"AUTO FISHING":"MANUAL FISHING",gold);
            const bool ready=answerable();
            if(!book.automatic || ready) {
                s.button(9,88,147,82,"",ready && side<0);
                s.button(164,88,147,82,"",ready && side>0);
                for(int d=-1;d<=1;d+=2) {
                    bool lit=ready && side==d;
                    int x=160+d*78;
                    Color c=lit?(critical?gold:mint):line;
                    for(int i=-15;i<=15;i++) s.box(x+d*(10-(i<0?-i:i)),126+i,5,2,c);
                    s.box(x-21,124,44,5,c);
                }
            } else {
                s.panel(9,88,302,82,navy,line);
                shard(s,160,111);
                s.center(160,136,after?status:replay?"Catching up...":"Watching the line",ivory);
            }
            s.button(9,183,107,39,"B  STOP");
            s.button(124,183,187,39,"X  CATCH JOURNAL");
        } else {
            const char *label[]={"ZONE","SPOT","ROD","BAIT"};
            const char *value[]={book.zone().name,book.spot().name,book.pole().name,book.tackle().name};
            for(int i=0;i<4;i++) {
                int y=52+i*32;
                s.panel(8,y,304,29,cursor==i?focus:navy,cursor==i?mint:line);
                s.text(15,y+11,"<",gold);
                s.text(28,y+11,label[i],cursor==i?mint:blue);
                s.text(69,y+11,value[i],ivory,1,225);
                s.text(297,y+11,">",gold);
            }
            s.button(9,183,89,39,book.automatic?"Y  AUTO":"Y  MANUAL");
            s.button(103,183,114,39,"A  CAST",true);
            s.button(222,183,89,39,"X  LOG");
        }
        const char *hint=casting && !book.automatic?"Match the lit arrow with Left or Right":"SD ONLY    /    L OR R   TABS";
        s.center(160,228,diskError?"JOURNAL SAVE FAILED":hint,diskError?rose:blue);
    }
};
} // namespace angling

using Fishing=angling::Renderer;
} // namespace xifo
#ifdef XIFO_FISH_ART
#undef XIFO_FISH_ART
#endif
