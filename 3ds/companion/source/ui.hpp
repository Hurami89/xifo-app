#pragma once
#include "fox_badges.h"
#include "pixels.hpp"
#include "weather.hpp"
#include "armory.hpp"
#include "stable.hpp"
#include "local.hpp"

namespace xifo {
enum class Action { None, Refresh, Forget, Search, OpenLocal, Stable };
enum class Key { Previous, Next, Left, Right, Up, Down, A, B, X, Y, Select };
} // namespace xifo
#include "fishing.hpp"
#include "ventures.hpp"
namespace xifo {
struct Guide {
    const char *title, *line[5];
};
inline constexpr Guide guides[]={
    {"TIME AND WEATHER",{
        "Use SELECT to set the 3DS clock's UTC offset.",
        "Adjust it manually after a daylight saving change.",
        "One Vana day lasts 57 min and 36 sec on Earth.",
        "The weather follows a fixed calendar, as on retail.",
        "A bar is the share of the hour or day it takes."}},
    {"PAIR THE ARMORY",{
        "In launcher > Characters, make a new pairing code.",
        "Tap ME and enter the six letters or numbers.",
        "Use it within ten minutes. Keep the code private.",
        "This console stays linked until you forget it.",
        "Revoke all devices in the launcher if needed."}},
    {"CHARACTERS AND SQUADS",{
        "Unpaired? Export in the 3DS game, then tap X in ME.",
        "Use left / right to select another character.",
        "On SQUAD, use up / down to page through members.",
        "Refresh after the launcher uploads a new snapshot.",
        "Paired? B in ME opens your stable report."}},
    {"HUB AND TRANSFER",{
        "Use the game launcher for Play on another device.",
        "Follow its instructions for source and target.",
        "The Armory code only connects this companion.",
        "It does not transfer or create a playable character.",
        "Keep the original save until the transfer is verified."}}
};
struct View {
    Fishing fishing{};
    Ventures ventures{};
    Preferences prefs{};
    int tab=0, dayDelta=0, selected=0, page=0, guide=0;
    bool setting=false, askForget=false, save=false, diskError=false, noMatch=false;
    int oldOffset=0;
    int64_t now=0;
    const Roster *roster=nullptr;
    const Stable *stable=nullptr;
    const char *stableError=nullptr;
    bool inStable=false;
    bool paired=false, busy=false;
    Local local=Local::Closed;
    Card snapshot{};
    int64_t modified=0;
    void closeLocal() { local=Local::Closed; modified=0; page=selected=0; wipe(&snapshot,sizeof snapshot); }
    const char *status="";
    const Card *card() const {
        if (local==Local::Loaded) return &snapshot;
        return roster && selected>=0 && selected<roster->count ? &roster->cards[selected] : nullptr;
    }
    bool hasStable() const {
        return tab==1 && paired && local==Local::Closed && card() && Stable::eligible(*card());
    }
    StablePanel stablePanel() const {
        const char *owner=card()->name;
        const bool match=stable && (!stable->reported || stable->matches(owner));
        return {match && !busy && !stableError ? stable : nullptr,owner,stableError,busy};
    }
    int pageCount() const { return card() && card()->count ? (card()->count+4)/5 : 1; }
    void openSettings() { oldOffset=prefs.offset; setting=true; askForget=false; }
    void commitSettings() { prefs.configured=true; save=true; setting=false; }
    void changeTab(int delta) { tab=wrap(tab+delta,6); askForget=false; inStable=false; }
    void advance(int64_t utc) {
        now=utc;
        if (!setting && tab==4) fishing.tick(now);
    }
    void zone(int index) { prefs.zone=wrap(index,zoneCount); save=true; noMatch=false; }
    void search(const char *query) {
        if (!*query) return;
        const auto lower=[](char c){ return (c>='A' && c<='Z') ? c+32 : int(c); };
        for (int i=1;i<=zoneCount;++i) {
            const int n=wrap(prefs.zone+i,zoneCount);
            for (const char *s=zones[n].name;*s;++s) {
                size_t j=0;
                while (query[j] && s[j] && lower(query[j])==lower(s[j])) ++j;
                if (!query[j]) { zone(n); return; }
            }
        }
        noMatch=true;
    }
    Action key(Key k) {
        const int h=k==Key::Left ? -1 : k==Key::Right ? 1 : 0;
        const int v=k==Key::Up ? -1 : k==Key::Down ? 1 : 0;
        if (setting) {
            const int n=prefs.offset+h-4*v;
            if (n>=-48 && n<=56) prefs.offset=n;
            if (k==Key::A) commitSettings();
            if (k==Key::B && prefs.configured) { setting=false; prefs.offset=oldOffset; }
            return Action::None;
        }
        if (askForget) {
            if (k==Key::A) { askForget=false; page=selected=0; return Action::Forget; }
            if (k==Key::B || k==Key::X) askForget=false;
            return Action::None;
        }
        if (k==Key::Select) openSettings();
        else if (k==Key::Previous) changeTab(-1);
        else if (k==Key::Next) changeTab(1);
        else if (inStable) {
            if (k==Key::B || !hasStable()) inStable=false;
            else if (k==Key::A && !busy) return Action::Stable;
        }
        else if (tab==4) {
            constexpr char buttons[]="  LRUDABXY ";
            fishing.tick(now);
            fishing.key(buttons[int(k)]);
        } else if (tab==5) ventures.key(k,card(),now);
        else if (tab==0) {
            if (h) zone(prefs.zone+h);
            if (v) dayDelta=wrap(dayDelta+v,7);
            if (k==Key::A) return Action::Search;
            if (k==Key::Y || k==Key::B) { dayDelta=0; noMatch=false; }
        } else if (tab==3) guide=wrap(guide+h+v,4);
        else {
            if (h && card() && local!=Local::Loaded) { selected=wrap(selected+h,roster->count); page=0; }
            if (v && tab==2) page=wrap(page+v,pageCount());
            if (k==Key::B && hasStable() && !busy) { inStable=true; return Action::Stable; }
            if (k==Key::A && !busy) {
                if (local==Local::Loaded) return Action::OpenLocal;
                if (local!=Local::Closed) closeLocal();
                return Action::Refresh;
            }
            if (k==Key::X && !busy) {
                if (local==Local::Loaded) closeLocal();
                else if (paired) askForget=true;
                else return Action::OpenLocal;
            }
            if (k==Key::Y && paired && !busy && local!=Local::Loaded) return Action::OpenLocal;
        }
        return Action::None;
    }
    Action touch(int x,int y) {
        if (x<0 || x>=320 || y<0 || y>=240) return Action::None;
        if (setting) {
            if (y>=80 && y<130) return key(x<80 ? Key::Down : x<160 ? Key::Left : x<240 ? Key::Right : Key::Up);
            if (y>=145 && y<190) return key(Key::A);
            if (y>=190) return key(Key::B);
        } else if (askForget) {
            if (y>=124 && y<178) return key(x<160 ? Key::B : Key::A);
        } else if (y<46) changeTab(x*6/320-tab);
        else if (inStable) {
            if (y>=178 && y<217) return key(x<160 ? Key::A : Key::B);
        }
        else if (tab==4 && y>=48) { fishing.tick(now); fishing.touch(x,y); }
        else if (tab==5 && y>=48) ventures.touch(x,y,card(),now);
        else if (tab==3) { if (y>=50 && y<218) guide=(y-50)/42; }
        else if (y>=50 && y<92) return key(x<160 ? Key::Left : Key::Right);
        else if (y>=94 && y<135 && (tab==0 || tab==2)) return key(x<160 ? Key::Up : Key::Down);
        else if (y>=141 && y<184) return key(hasStable() && x>=160 ? Key::B : tab==0 && x>=200 ? Key::Y : Key::A);
        else if (y>=186 && y<219) return key(tab==0 ? Key::Select : paired && local!=Local::Loaded && x>=160 ? Key::Y : Key::X);
        return Action::None;
    }
    void top(Screen s) const {
        if (!setting && inStable && hasStable()) {
            const unsigned tick=now>0 ? unsigned((now*stablegrid::fps/1000)%stablegrid::frameCount) : 0u;
            stablePanel().top(s,tick);
            return;
        }
        if (!setting && tab==4) { fishing.top(s); return; }
        if (!setting && tab==5) { ventures.top(s,card(),now); return; }
        char buf[96];
        const Clock time=clockAt(now);
        const Moon m=moon(time.day);
        s.sky(time.hour,int((now>0 ? now/200 : 0)%980));
        s.text(14,9,"X I F O",gold);
        s.text(78,9,"FOREVER OFFLINE",blue);
        s.box(14,22,174,1,0x476796);
        s.box(14,22,41,1,0xe7c17f);
        s.sparkle(188,22,2,gold);
        snprintf(buf,sizeof buf,"V%s",version);
        s.text(316,7,buf,blue,1,81);
        snprintf(buf,sizeof buf,"%02d:%02d",time.hour,time.minute);
        s.text(15,36,buf,0x010a20,4);
        s.text(13,33,buf,ivory,4);
        s.text(145,33,DAYS[time.weekday],mint,2);
        s.text(146,54,"VANA'DIEL",blue);
        s.dial(361,46,23,0xffcf84);
        s.moonDisk(361,46,time.day);
        snprintf(buf,sizeof buf,"%s  %d%%",MOON_NAMES[m.phase],m.percent);
        s.text(14,75,buf,gold);
        s.text(151,75,prefs.configured ? "LOCAL RTC" : "SET UTC OFFSET",blue);
        s.folio(8,94,384,138);
        if (setting) {
            s.text(22,109,"SYSTEM CLOCK",gold,2);
            s.text(22,141,"The 3DS clock uses local time.",ivory);
            s.text(22,158,"Set the UTC offset where you live for accurate weather.",ivory);
            s.text(22,184,"Example: Los Angeles is -08:00 in standard time,",blue);
            s.text(22,199,"and -07:00 in daylight saving time.",blue);
        } else if (tab==0) {
            const int d=time.day+dayDelta;
            const Zone &z=zones[prefs.zone];
            const Odds o=forecast(prefs.zone,d,dayDelta ? -1 : time.hour);
            s.text(21,107,z.name,ivory,2,354);
            snprintf(buf,sizeof buf,"%s  /  %s  /  %s",z.area,DAYS[wrap(d,8)],dayDelta ? "SHARE OF DAY" : "THIS HOUR");
            s.text(21,130,buf,blue);
            for (int i=0;i<o.count && i<3;++i) {
                const Chance &a=o.items[i]; const int y=151+i*23;
                s.text(21,y,WX_NAME[a.wx],i==0 ? mint : ivory);
                const Color gloss=i==0 ? mint : i==1 ? gold : blue;
                s.box(135,y-1,194,10,0x617da2);
                s.box(136,y,192,8,0x060e27);
                int span=190*a.pct/100;
                s.wash(137,y+1,span,6,gloss,s.tint(gloss,0x12204c,151));
                for (int t=1;t<10;t++) s.box(136+t*19,y+6,1,2,0x263363);
                if (span>0) s.sparkle(136+span,y+3,2,ivory);
                snprintf(buf,sizeof buf,"%3d%%",a.pct); s.text(345,y,buf,ivory);
            }
            s.text(21,216,"THE SAME ON EVERY WORLD, SO IT IS EXACT",blue);
        } else if (tab==3) {
            s.text(21,106,guides[guide].title,gold,2);
            s.box(21,126,357,1,0x816949);
            snprintf(buf,sizeof buf,"0%d / 04",guide+1);
            s.text(335,109,buf,blue);
            for (int i=0;i<5;++i) s.text(21,135+i*18,guides[guide].line[i],i==4 ? mint : ivory);
        } else if (!card()) {
            s.text(21,107,paired ? "YOUR ARMORY" : "LINK YOUR ARMORY",gold,2);
            s.text(21,141,paired ? "No characters in this view." : "In Characters, generate a six-character app code.");
            s.text(21,158,paired ? "Sync a character in the launcher, then refresh." : "Use the code within ten minutes.");
            s.text(21,185,paired ? "This console stays linked until you forget it." : "3DS only? Export a snapshot in the game.",blue);
            s.text(21,204,paired ? "Only the sealed link is on the SD card." : "Press X to read the local SD file offline.",blue);
        } else if (tab==1) {
            const Card &c=*card();
            s.text(21,107,c.name,gold,2,204);
            if (local==Local::Loaded) {
                s.text(290,107,job(c.job),mint,2);
                s.text(21,133,"LOCAL SD SNAPSHOT  /  READ ONLY",blue);
                const char *mode=c.mode==4 && c.plus ? "Randomized / Permadeath" : c.modeLabel();
                snprintf(buf,sizeof buf,"%s%s",mode,c.dead ? "  FALLEN" : "");
                s.text(21,155,buf,c.dead ? rose : ivory,1);
                snprintf(buf,sizeof buf,"SQUAD  %d",c.count);
                s.text(21,176,buf,mint);
                const int64_t rtc=now/1000+prefs.offset*900;
                if (modified>0 && modified<=rtc)
                    snprintf(buf,sizeof buf,"SD FILE UPDATED  %ld MIN AGO",long((rtc-modified)/60));
                else snprintf(buf,sizeof buf,"SD FILE TIME UNKNOWN");
                s.text(21,207,buf,blue);
                return;
            }
            if (c.sub) snprintf(buf,sizeof buf,"%s%d/%s%d",job(c.job),c.level,job(c.sub),c.subLevel);
            else snprintf(buf,sizeof buf,"%s%d",job(c.job),c.level);
            s.text(233,107,buf,mint,2,150);
            snprintf(buf,sizeof buf,"%s  /  %s%s",c.world[0] ? c.world : "WORLD",c.modeLabel(),c.dead ? "  FALLEN" : "");
            s.text(21,132,buf,c.dead ? rose : blue,1,355);
            for(int stat=0;stat<2;++stat) {
                int x=20+stat*182;
                Color glow=stat?0x83d8ff:0xffaaa9;
                s.panel(x,147,176,28,stat?0x11315e:0x462148,0x586f97);
                s.gemMark(x+13,160,8,ivory,glow);
                snprintf(buf,sizeof buf,"%s %d",stat?"MP":"HP",stat?c.mp:c.hp);
                s.text(x+23,154,buf,glow,strlen(buf)>12?1:2,149);
            }
            snprintf(buf,sizeof buf,"RANK %d    QUESTS %d    SQUAD %d    DEATHS %d",c.rank,c.quests,c.count,c.deaths);
            s.text(21,184,buf,ivory,1,358);
            if (c.synced>0 && now>=1000*c.synced) {
                const int minutes=int((now-1000*c.synced)/60000);
                if (minutes<60) snprintf(buf,sizeof buf,"LAST UPLOAD  %d MIN AGO",minutes);
                else snprintf(buf,sizeof buf,"LAST UPLOAD  %d H AGO",minutes/60);
                s.text(21,207,buf,blue);
            } else s.text(21,207,"LAST UPLOAD TIME UNKNOWN",blue);
        } else {
            const Card &c=*card();
            snprintf(buf,sizeof buf,"%s   /   SQUAD   %d%s",c.name,c.count,local==Local::Loaded ? "   /   LOCAL SD" : "");
            s.text(21,105,buf,gold,1);
            s.box(21,118,357,1,0x856e4b);
            if (!c.count) s.text(21,148,"No squad in this snapshot.",blue);
            for (int n=page*5;n<c.count && n<page*5+5;++n) {
                const Member &mate=c.mates[n]; const int y=128+n%5*20;
                if ((n&1)==0) s.box(16,y-4,368,16,0x1a3157);
                static constexpr Color stones[]={0x6acad9,0xffbe70,0x90dfb3,0xb995f3,0xfc9091};
                s.gemMark(25,y+3,6,ivory,stones[unsigned(mate.job)%5]);
                s.text(35,y,mate.name,ivory,1,119);
                if (local==Local::Loaded) snprintf(buf,sizeof buf,"%s %d",job(mate.job),mate.level);
                else snprintf(buf,sizeof buf,"%s %d / %s",job(mate.job),mate.level,job(mate.sub));
                s.text(161,y,buf,mint,1,88); s.text(254,y,mate.role,blue,1,123);
            }
        }
    }
    void bottom(Screen s) const {
        char buf[96]; s.wash(0,0,320,240,0x1c2850,0x060f24);
        if (setting) {
            s.center(160,15,"3DS CLOCK OFFSET",gold);
            const int n=prefs.offset<0 ? -prefs.offset : prefs.offset;
            snprintf(buf,sizeof buf,"UTC %c%02d:%02d",prefs.offset<0 ? '-' : '+',n/4,n%4*15);
            s.center(160,40,buf,ivory,3);
            const char *amounts[]={"-1 H","-15 M","+15 M","+1 H"};
            for (int i=0;i<4;++i) s.button(4+i*80,80,72,46,amounts[i]);
            s.button(8,145,304,42,"A   SAVE OFFSET",true);
            if (prefs.configured) s.center(160,204,"B   CANCEL",blue);
            s.center(160,225,"UP / DOWN  HOURS    LEFT / RIGHT  MINUTES",blue);
            return;
        }
        if (askForget) {
            s.center(160,41,"FORGET THIS LINK?",gold,2);
            s.center(160,80,"Removes the saved link from this SD card.");
            s.center(160,96,"Your other devices will stay linked.",blue);
            s.button(8,124,148,50,"B   CANCEL",true);
            s.button(164,124,148,50,"A   FORGET");
            return;
        }
        if (tab==4) fishing.bottom(s);
        if (tab==5) ventures.bottom(s,card(),now);
        const char *labels[]={"WEATHER","ME","SQUAD","GUIDE","FISHING","VENTURES"};
        s.box(0,0,320,48,ink);
        for (int i=0;i<6;++i) {
            const int left=(i*320+5)/6, right=((i+1)*320+5)/6;
            const int mid=(left+right)/2;
            const bool on=i==tab;
            s.panel(left+1,3,right-left-2,40,on?focus:navy,on?gold:line);
            if(on) {
                s.box(left+4,5,right-left-8,1,0xffedb7);
                s.box(left+6,42,right-left-12,1,0xffd080);
                s.wash(mid-11,7,23,19,0x315a9c,0x102452);
            }
            static constexpr int marks[]={5,6,0,2,7,8};
            static constexpr Color hues[]={0x95dcff,0xc4b3ff,0x95eabb,0xf6d1a0,0x63e3eb,0xffae9a};
            for(int j=0;j<15;++j) {
                const unsigned mask=fox_badges[marks[i]][j];
                for(int k=0;k<15;++k) if(mask & (1u<<k)) {
                    s.dot(mid-7+k,10+j,0x020929);
                    s.dot(mid-7+k,9+j,on?(j<7?0xfff1bc:gold):(j<4?ivory:hues[i]));
                }
            }
            if (on) {
                s.sparkle(mid-13,16,2,gold);
                s.sparkle(mid+13,16,2,gold);
            }
            s.center(mid,29,labels[i],on?gold:ivory);
            if (on) {
                for(int lineNo=0;lineNo<5;++lineNo)
                    s.box(mid-5+lineNo,43+lineNo,11-2*lineNo,1,lineNo<2?ivory:gold);
            }
        }
        if (tab==4 || tab==5) return;
        if (inStable && hasStable()) { stablePanel().bottom(s); return; }
        if (tab==3) {
            for (int i=0;i<4;++i) s.button(8,50+42*i,304,37,guides[i].title,i==guide);
        } else if (tab==0) {
            snprintf(buf,sizeof buf,"<   ZONE %02d / %02d   >",prefs.zone+1,zoneCount);
            s.button(8,51,304,38,buf);
            if (dayDelta) snprintf(buf,sizeof buf,"<   %s   +%d DAY%s   >",DAYS[wrap(clockAt(now).day+dayDelta,8)],dayDelta,dayDelta==1 ? "" : "S");
            else snprintf(buf,sizeof buf,"<   TODAY   >");
            s.button(8,95,304,38,buf);
            s.button(8,141,185,39,noMatch ? "NO MATCH  /  RETRY" : "A   FIND ZONE",true);
            s.button(200,141,112,39,"Y   NOW");
            s.button(8,187,304,30,"SELECT   CLOCK OFFSET");
        } else {
            if (card()) {
                if (local==Local::Loaded) s.center(160,66,"3DS GAME  /  LOCAL SD",gold);
                else {
                    snprintf(buf,sizeof buf,"<   %s   %d / %d%s   >",card()->name,selected+1,roster->count,roster->limited ? "+" : "");
                    s.button(8,51,304,38,buf);
                }
                if (tab==2) {
                    snprintf(buf,sizeof buf,"<   PAGE %d / %d   >",page+1,pageCount());
                    s.button(8,95,304,38,buf);
                }
            } else s.center(160,71,"XIFOREVER.COM  /  ARMORY",ivory);
            if (tab==1 || !card()) s.center(160,110,busy ? "SYNC IN PROGRESS" : local!=Local::Closed ? localMessage(local) : status,blue);
            if (!busy && hasStable()) {
                s.button(8,141,148,39,"A   REFRESH");
                s.button(164,141,148,39,"B   STABLE",true);
            } else s.button(8,141,304,39,busy ? "CONNECTING..." : local==Local::Loaded ? "A   RELOAD SD FILE" : paired ? "A   REFRESH" : "A   ENTER PAIRING CODE",!busy);
            if (!busy && paired && local!=Local::Loaded) {
                s.button(8,187,148,30,"X   FORGET LINK");
                s.button(164,187,148,30,"Y   3DS SNAPSHOT");
            } else if (!busy) s.button(8,187,304,30,local==Local::Loaded ? "X   CLOSE LOCAL FILE" : "X   OPEN 3DS SNAPSHOT");
        }
        s.center(160,225,diskError ? "PREFERENCES NOT SAVED" : tab==2 && card() ? (busy ? "REFRESHING..." : local==Local::Loaded ? localMessage(local) : status) : "L / R   TABS         START   EXIT",diskError ? rose : blue);
    }
};
} // namespace xifo
