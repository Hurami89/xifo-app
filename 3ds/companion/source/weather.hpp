#pragma once
#include "generated.hpp"
#include <stdio.h>
#include <string.h>

namespace xifo {
inline int wrap(int n, int total) { return (n % total + total) % total; }
inline int zoneIndex(int id) {
    for (int i=0; i<zoneCount; ++i) if (zones[i].id == id) return i;
    return 0;
}
struct Preferences {
    int zone=0, offset=0; // UTC offset in quarter hours; console RTC stores wall time
    bool configured=false;
    bool read(const char *file) {
        FILE *f=fopen(file,"rb");
        if (!f) return false;
        int id=0, tz=0;
        const int fields=fscanf(f,"X1 %5d %4d",&id,&tz);
        fclose(f);
        if (fields!=2 || tz < -48 || tz>56) return false;
        zone=zoneIndex(id);
        offset=tz;
        configured=true;
        return true;
    }
    bool write(const char *file) const {
        FILE *f=fopen(file,"wb");
        if (!f) return false;
        const int count=fprintf(f,"X1 %d %d\n", zones[zone].id, offset);
        return fclose(f)==0 && count>0;
    }
};
struct Clock { int day, hour, minute, weekday; };
inline Clock clockAt(int64_t unixMs) {
    const int64_t elapsed=unixMs-1000LL*BASE;
    const int day=int(elapsed/DAY_MS)-(elapsed%DAY_MS<0);
    const int t=int(elapsed-int64_t(day)*DAY_MS)/(DAY_MS/1440);
    return {day,t/60,t%60,wrap(day,8)};
}
struct Moon { int percent, phase; };
inline Moon moon(int day) {
    const int m=wrap(day+886*360+26,84);
    const int p=(100*(m<42 ? 42-m : m-42)+21)/42;
    const bool up=m>42, down=m>0 && m<42;
    int phase;
    if (p<=5 || (p<=10 && down)) phase=0;
    else if (p>=7 && p<=38 && up) phase=1;
    else if (p>=40 && p<=55 && up) phase=2;
    else if (p>=57 && p<=88 && up) phase=3;
    else if (p>=95 || (p>=90 && up)) phase=4;
    else if (p>=62 && p<=93 && down) phase=5;
    else if (p>=45 && p<=60 && down) phase=6;
    else if (p>=12 && p<43 && down) phase=7;
    else phase= up ? (p<50 ? 1 : 3) : (p<50 ? 7 : 5);
    return {p,phase};
}
struct Chance { int wx=0, pct=0; };
struct Odds {
    Chance items[3]{};
    int count=0;
    void add(int wx, int pct) {
        for (int i=0;i<count;++i) if (items[i].wx==wx) { items[i].pct+=pct; return; }
        items[count++]={wx,pct};
    }
    void sort() {
        for (int i=1;i<count;++i) for (int j=i;j>0 && items[j].pct>items[j-1].pct;--j) {
            const Chance tmp=items[j]; items[j]=items[j-1]; items[j-1]=tmp;
        }
    }
};
// Match src/weather/engine.ts including the order of ties after the fog conversion.
inline Odds forecast(int zone, int day, int hour=-1) {
    const Zone &z=zones[zone];
    const int n=tables[z.table][wrap(day,CYCLE)];
    Odds o;
    o.add(n>>10,50); o.add((n>>5)&31,35); o.add(n&31,15);
    o.sort();
    if (z.town || hour<2 || hour>=7) return o;
    int fog=0;
    for (int i=0;i<o.count;++i) if (o.items[i].wx<4) fog+=o.items[i].pct;
    if (!fog) return o;
    Odds result;
    result.add(3,fog);
    for (int i=0;i<o.count;++i) if (o.items[i].wx>=4) result.add(o.items[i].wx,o.items[i].pct);
    result.sort();
    return result;
}
} // namespace xifo
