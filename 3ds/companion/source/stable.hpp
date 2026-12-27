#pragma once
#include "armory.hpp"
#include "stable_art.hpp"
#include <stdio.h>

namespace xifo {
// One view of a server report. Only the portrait moves with the console clock.
struct StablePanel {
    const Stable *report;
    const char *owner, *error;
    bool busy;

    static void gauge(Screen s,int x,int y,int w,int value,int cap,Color color) {
        const int fill=(w-2)*value/cap;
        s.box(x,y,w,7,0x070e22);
        s.box(x+1,y+1,w-2,5,0x293a5d);
        s.box(x+1,y+1,fill,5,Screen::tint(color,ink,80));
        s.box(x+1,y+1,fill,3,color);
        s.box(x+1,y+1,fill,1,Screen::tint(color,ivory,105));
    }
    void top(Screen s,unsigned frame) const {
        s.wash(0,0,400,240,0x2d365d,0x061128);
        s.gemMark(16,17,8,ivory,gold);
        s.text(31,10,"CHOCOBO RAISING",gold,2);
        s.text(392-int(strlen(owner))*6,14,owner,ivory);
        s.box(10,31,380,1,0x967552);
        s.sparkle(200,31,3,gold);
        if (!report || !report->reported || !report->enabled) {
            s.folio(9,48,382,172);
            s.gemMark(200,88,18,gold,0xea994c);
            const char *title=busy ? "VISITING STABLE" : error ? "REPORT UNAVAILABLE" :
                report && report->reported ? "RAISING DISABLED" : "NO REPORT YET";
            s.center(200,123,title,ivory,2);
            s.center(200,157,busy ? "Reading the latest report from the Hub." : error ? error :
                report && report->reported ? "This world has Chocobo Raising turned off." :
                "Visit your stable in game and sync the launcher.",blue);
            return;
        }
        const Stable &b=*report;
        constexpr const char *ages[]={"Empty","Egg","Chick","Adolescent","Adult","Adult","Adult","Retirement"};
        constexpr const char *colors[]={"Yellow","Black","Blue","Red","Green"};
        char buf[80];
        s.panel(8,39,210,126,ink,gold);
        stablePortrait(s,13,44,b.stage,b.color,b.traits,frame);
        s.panel(224,39,168,126,navy);
        if (b.stage<2) {
            s.center(308,64,b.stage ? "EGG" : "EMPTY",gold,2);
            if (b.stage) {
                snprintf(buf,sizeof buf,"Day %d",b.day);
                s.center(308,96,buf,ivory);
                s.center(308,116,"Incubating",mint);
            } else {
                s.center(308,96,"Biscuit is ready",ivory);
                s.center(308,111,"for a new arrival.",ivory);
            }
            s.folio(8,175,384,55);
            s.center(200,192,b.stage ? "Visit the trainer for a daily report." : "Bring a chocobo egg to a trainer.",gold);
            s.center(200,207,b.stage ? "Growth details appear after hatching." : "Start in San d'Oria, Bastok or Windurst.",blue);
            return;
        }
        const bool unnamed=!*b.first || (!strcmp(b.first,"Chocobo") && !strcmp(b.last,"Chocobo"));
        if (unnamed) snprintf(buf,sizeof buf,"%s",b.stage==2 ? "Little chick" : "Your chocobo");
        else snprintf(buf,sizeof buf,"%s%s",b.first,b.last);
        if (strlen(buf)>25) memcpy(buf+22,"...",4);
        const int size=strlen(buf)<=13 ? 2 : 1;
        s.center(308,size==2 ? 48 : 51,buf,gold,size);
        snprintf(buf,sizeof buf,"%s  /  Day %d",ages[b.stage],b.day);
        s.center(308,69,buf,ivory);
        snprintf(buf,sizeof buf,"%s%s%s",b.stage>=3 ? colors[b.color] : "",b.stage>=3 ? "  /  " : "",b.sex ? "Female" : "Male");
        s.center(308,81,buf,blue);
        const auto vital=[&](int y,const char *title,int value,int cap,Color color){
            s.text(235,y,title,ivory);
            snprintf(buf,sizeof buf,"%d / %d",value,cap);
            s.text(382-int(strlen(buf))*6,y,buf,color);
            gauge(s,235,y+9,146,value,cap,color);
        };
        vital(97,"Energy",b.energy,100,mint);
        vital(118,"Fullness",b.hunger,255,gold);
        vital(139,"Affection",b.affection,255,rose);
        s.folio(8,175,384,55);
        const auto stat=[&](int x,const char *label,int value,Color color) {
            s.center(x,184,label,blue);
            snprintf(buf,sizeof buf,"%d",value);
            s.center(x,196,buf,ivory,2);
            gauge(s,x-37,214,74,value,255,color);
        };
        stat(62,"Strength",b.strength,0xff9279);
        stat(154,"Endurance",b.endurance,0x88d380);
        stat(246,"Discernment",b.discernment,0x84ccff);
        stat(338,"Receptivity",b.receptivity,0xd2a6ff);
    }
    void bottom(Screen s) const {
        s.folio(8,56,304,115);
        if (!report || !report->reported || !report->enabled) {
            s.center(160,80,"ARMORY  /  STABLE",gold);
            s.center(160,106,"The latest game report appears here.",ivory);
            s.center(160,128,"A checks for a new snapshot.",blue);
        } else {
            const Stable &b=*report;
            constexpr const char *towns[]={"Stable","San d'Oria","Bastok","Windurst"};
            constexpr const char *plans[]={"Basic care","Rest","Take a walk","Listen to music","Exercise alone",
                "Exercise in a group","Play with children","Play with chocobos","Carry packages","Exhibit to the public",
                "Deliver messages","Dig for treasure","Act in a play"};
            constexpr const char *conditions[]={"Injured","Sick","Stomachache","Lonely","High spirits","Sleeping",
                "Very ill","Bored","Spoiled","Run away","Lovesick","Crying at night","Full of energy","Bright and focused"};
            s.text(21,69,b.stage ? towns[b.location] : "Stable",gold);
            char buf[64];
            snprintf(buf,sizeof buf,"%d queued",b.waiting);
            s.text(299-int(strlen(buf))*6,69,buf,b.waiting ? gold : blue);
            s.box(21,82,278,1,line);
            if (b.stage>1) {
                s.text(21,91,"Today",blue); s.text(98,91,b.stage==7 ? "Retirement" : plans[b.plan],ivory);
                s.text(21,108,"Condition",blue);
                int total=0;
                const char *first="Normal";
                for (unsigned i=0;i<14;++i) if (b.conditions&(1u<<i)) {
                    if (!total) first=conditions[i];
                    ++total;
                }
                if (total>1) snprintf(buf,sizeof buf,"%s +%d more",first,total-1);
                s.text(98,108,total>1 ? buf : first,total ? gold : mint);
                s.text(21,125,"Traits",blue);
                if (b.stage<4 || !b.traits) s.text(98,125,b.stage<4 ? "Visible at adulthood" : "Standard",ivory);
                else {
                    snprintf(buf,sizeof buf,"%s%s%s",b.traits&1 ? "Large talons " : "",b.traits&2 ? "Full tail " : "",b.traits&4 ? "Large beak" : "");
                    s.text(98,125,buf,ivory);
                }
            } else {
                s.center(160,99,b.stage ? "A chick is on the way." : "No chocobo is being raised.",ivory);
                s.center(160,119,"Refresh after your next launcher sync.",blue);
            }
            const int64_t age=b.now-b.at;
            if (!b.at || age<0) snprintf(buf,sizeof buf,"Snapshot time unknown");
            else if (age<3600) snprintf(buf,sizeof buf,"Report age at sync  /  %d min",int(age/60));
            else if (age<86400) snprintf(buf,sizeof buf,"Report age at sync  /  %d h",int(age/3600));
            else snprintf(buf,sizeof buf,"Report age at sync  /  %d d",int(age/86400));
            s.center(160,149,buf,age>=86400 ? gold : blue);
        }
        s.button(8,178,148,39,busy ? "CONNECTING..." : "A   REFRESH",!busy);
        s.button(164,178,148,39,"B   BACK TO ME");
        s.center(160,226,"READ ONLY  /  CARE IN GAME OR IN THE APP",blue);
    }
};
} // namespace xifo
