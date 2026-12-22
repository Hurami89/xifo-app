#pragma once
#include "armory.hpp"
#include <stdio.h>

namespace xifo {
enum class Local { Closed, Loaded, Missing, Invalid };
inline const char *localMessage(Local state) {
    if (state==Local::Loaded) return "LOCAL SD SNAPSHOT  /  READ ONLY";
    if (state==Local::Invalid) return "INVALID SD FILE  /  EXPORT AGAIN";
    return "NO SD FILE  /  EXPORT FROM THE GAME";
}
// Deliberately separate from Armory: one printable ASCII file, no credentials,
// no supplied file paths or commands, and a single read-only character.
class SnapshotReader {
    const char *p, *end;
    bool take(char c) { if (p==end || *p!=c) return false; ++p; return true; }
    bool number(int &value,int maximum) {
        value=0;
        const char *start=p;
        while (p<end && *p>='0' && *p<='9') {
            value=10*value+(*p++-'0');
            if (value>maximum || p-start>2) return false;
        }
        return start!=p;
    }
    bool nameJob(Member &m) {
        int n=0;
        while (p<end && *p!='|') {
            if (*p<32 || *p>126 || n>=20) return false;
            m.name[n++]=*p++;
        }
        return n && m.name[0]!=' ' && m.name[n-1]!=' ' && take('|') && number(m.job,22) && m.job && take('|');
    }
public:
    SnapshotReader(const char *data,size_t size):p(data),end(data+size) {}
    bool parse(Card &c) {
        if (end-p<6 || memcmp(p,"XIFO1\n",6)) return false;
        p+=6;
        int option=0,dead=0;
        if (!nameJob(c) || !number(c.mode,6) || c.mode==5 || !take('|') ||
            !number(option,1) || !take('|') || !number(dead,1) || !take('\n')) return false;
        if (option && c.mode!=4 && c.mode!=6) return false;
        c.plus=option!=0;
        c.dead=dead!=0;
        while (p<end) {
            if (c.count>=MaxMates) return false;
            Member &m=c.mates[c.count++];
            if (!nameJob(m) || !number(m.level,99) || !take('\n')) return false;
        }
        return true;
    }
};
inline Local readSnapshot(const char *file,Card &out) {
    wipe(&out,sizeof out);
    FILE *f=fopen(file,"rb");
    if (!f) return Local::Missing;
    char bytes[1025];
    const size_t size=fread(bytes,1,sizeof bytes,f);
    const bool ok=size<sizeof bytes && feof(f) && !ferror(f) && SnapshotReader(bytes,size).parse(out);
    fclose(f);
    wipe(bytes,sizeof bytes);
    if (!ok) wipe(&out,sizeof out);
    return ok ? Local::Loaded : Local::Invalid;
}
} // namespace xifo
