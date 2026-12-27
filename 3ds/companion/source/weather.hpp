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
    Chance items[20]{};
    int count=0;
};
// The rest matches src/weather/engine.ts, which follows the server: a pool has a fixed list of weather changes, so what
// a zone shows on a day, and for how much of it, is known.
inline constexpr int CYCLE_MINUTES=CYCLE*1440;
// The server's weather minute is 2.4f seconds: 5033165/2097152 s, a little longer than the calendar's.
inline int64_t weatherMinute(int64_t unixMs) {
    const int64_t elapsed=unixMs-1000LL*BASE;
    return elapsed<=0 ? 0 : elapsed*2097152/(5033165LL*1000);
}
// The change in force at a minute of the cycle.
inline int changeAt(const Pool &p, int minute) {
    int lo=0, hi=p.count;
    while (lo<hi) {
        const int mid=(lo+hi)/2;
        if (int(p.changes[mid]>>5)<=minute) lo=mid+1; else hi=mid;
    }
    return lo-1;
}
// How much of a day (or of one hour of it) each weather takes: whole percent adding to 100, the longest first.
inline Odds forecast(int zone, int day, int hour=-1) {
    const Pool &p=pools[zones[zone].pool];
    const int64_t start=1000LL*BASE+int64_t(day)*DAY_MS+(hour<0 ? 0 : int64_t(hour)*(DAY_MS/24));
    int64_t a=weatherMinute(start);
    const int64_t b=weatherMinute(start+(hour<0 ? DAY_MS : DAY_MS/24)), total=b-a;
    Odds o;
    if (total<=0) return o;
    int minutes[20]{};
    while (a<b) {
        const int minute=int(a%CYCLE_MINUTES), i=changeAt(p,minute);
        const int until=i+1<p.count ? int(p.changes[i+1]>>5) : CYCLE_MINUTES;
        const int span=int(b-a<until-minute ? b-a : until-minute);
        minutes[p.changes[i]&31]+=span;
        a+=span;
    }
    int percent[20]{}, left=100;
    for (int w=0;w<20;++w) left-=percent[w]=int(100LL*minutes[w]/total);
    bool raised[20]{};
    for (;left>0;--left) { // the largest remainders round up
        int best=-1;
        for (int w=0;w<20;++w) if (minutes[w] && !raised[w]) {
            const int64_t mine=100LL*minutes[w]%total, theirs=best<0 ? -1 : 100LL*minutes[best]%total;
            if (mine>theirs || (mine==theirs && minutes[w]>minutes[best])) best=w;
        }
        if (best<0) break;
        raised[best]=true; ++percent[best];
    }
    for (int w=0;w<20;++w) if (percent[w]) {
        int j=o.count++;
        for (;j>0 && (percent[w]>o.items[j-1].pct || (percent[w]==o.items[j-1].pct && minutes[w]>minutes[o.items[j-1].wx]));--j)
            o.items[j]=o.items[j-1];
        o.items[j]={w,percent[w]};
    }
    return o;
}
} // namespace xifo
