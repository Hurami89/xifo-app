#pragma once
#include "generated.hpp"
#include <stddef.h>
#include <string.h>

namespace xifo {
constexpr int MaxCharacters=32, MaxMates=18;
struct Member {
    char name[21]{}, role[21]{};
    int job=0, sub=0, level=0;
};
struct Card : Member {
    char world[41]{};
    int subLevel=0, hp=0, mp=0, rank=0, quests=0, mode=0, deaths=0;
    bool dead=false, plus=false;
    int64_t synced=0;
    int count=0;
    Member mates[MaxMates]{};
    const char *modeLabel() const {
        return mode==6 && plus ? "Era+" : modes[mode];
    }
};
struct Roster {
    int count=0;
    bool limited=false;
    Card cards[MaxCharacters]{};
};
struct Stable {
    char owner[21]{}, first[25]{}, last[25]{};
    bool reported=false, enabled=false;
    int64_t now=0, at=0;
    int stage=0, day=0, location=0, color=0, sex=0, plan=0, traits=0;
    int strength=0, endurance=0, discernment=0, receptivity=0, affection=0, energy=0, hunger=0;
    int waiting=0;
    uint32_t conditions=0;
    static bool eligible(const Card &c) {
        if (c.dead || (c.mode==6 && !c.plus)) return false;
        const size_t n=strlen(c.name);
        if (n<3 || n>15) return false;
        for (char ch:c.name) {
            if (!ch) break;
            if (!(ch>='a' && ch<='z') && !(ch>='A' && ch<='Z')) return false;
        }
        return true;
    }
    bool matches(const char *name) const {
        const auto lower=[](char ch){ return ch>='A' && ch<='Z' ? ch+32 : int(ch); };
        for (int i=0;;++i) {
            if (lower(owner[i])!=lower(name[i])) return false;
            if (!name[i]) return i>0;
        }
    }
};
inline const char *job(int n) { return n>0 && n<=22 ? JOBS[n-1] : "---"; }
inline void wipe(void *p, size_t n) {
    volatile unsigned char *v=static_cast<volatile unsigned char *>(p);
    while (n--) *v++=0;
}
inline bool normalizeCode(char *buf) {
    if (strlen(buf)!=6) return false;
    for (int i=0;i<6;++i) {
        if (buf[i]>='a' && buf[i]<='z') buf[i]=char(buf[i]-'a'+'A');
        if (!strchr("ABCDEFGHJKLMNPQRSTUVWXYZ23456789",buf[i])) return false;
    }
    return true;
}

// Bounded, forward-only reader for /me and /stable. Skip market, gear and bag
// subtrees in place. No allocation proportional to the number of JSON nodes.
class Reader {
    const char *p, *end;
    void space() { while (p<end && (*p==' '||*p=='\n'||*p=='\r'||*p=='\t')) ++p; }
    bool take(char ch) {
        space();
        if (p==end || *p!=ch) return false;
        ++p;
        return true;
    }
    bool literal(const char *s) {
        space();
        const size_t n=strlen(s);
        if (size_t(end-p)<n || memcmp(p,s,n)) return false;
        p+=n;
        return true;
    }
    bool string(char *out=nullptr, size_t cap=0) {
        if (!take('"')) return false;
        size_t used=0;
        while (p<end) {
            unsigned ch=(unsigned char)*p++;
            if (ch=='"') {
                if (cap) out[used]='\0';
                return true;
            }
            if (ch<32) return false;
            if (ch=='\\') {
                if (p==end) return false;
                ch=(unsigned char)*p++;
                if (ch=='u') {
                    ch=0;
                    for (int i=0;i<4;++i) {
                        if (p==end) return false;
                        const char digit=*p++;
                        int n;
                        if (digit>='0'&&digit<='9') n=digit-'0';
                        else if (digit>='A'&&digit<='F') n=digit-'A'+10;
                        else if (digit>='a'&&digit<='f') n=digit-'a'+10;
                        else return false;
                        ch=16*ch+n;
                    }
                } else if (ch && strchr("bfnrt",int(ch))) ch=' ';
                else if (!ch || !strchr("\"\\/",int(ch))) return false;
            }
            if (used+1<cap) out[used++]=ch>=32 && ch<=126 ? char(ch) : '?';
        }
        return false;
    }
    bool digit() const { return p<end && *p>='0' && *p<='9'; }
    bool digits() {
        if (!digit()) return false;
        while (digit()) ++p;
        return true;
    }
    bool number() {
        space();
        if (p<end && *p=='-') ++p;
        if (p<end && *p=='0') ++p;
        else if (!digits()) return false;
        if (p<end && *p=='.') { ++p; if (!digits()) return false; }
        if (p<end && (*p=='e' || *p=='E')) {
            ++p;
            if (p<end && (*p=='+' || *p=='-')) ++p;
            if (!digits()) return false;
        }
        return true;
    }
    template<typename N> bool integer(N &out, int64_t limit=1000000000) {
        space();
        if (!digit()) return false;
        int64_t v=0;
        if (*p=='0') ++p;
        else while (digit()) {
            v=10*v+(*p++-'0');
            if (v>limit) return false;
        }
        out=N(v);
        return true;
    }
    bool boolean(bool &value) {
        if (literal("true")) { value=true; return true; }
        if (literal("false")) { value=false; return true; }
        return false;
    }
    template<class F> bool object(F field) {
        if (!take('{')) return false;
        if (take('}')) return true;
        do {
            char key[32];
            if (!string(key,sizeof key) || !take(':') || !field(key)) return false;
        } while (take(','));
        return take('}');
    }
    template<class F> bool array(F element) {
        if (!take('[')) return false;
        if (take(']')) return true;
        do { if (!element()) return false; } while (take(','));
        return take(']');
    }
    bool skip(int depth=0) {
        space();
        if (p==end || depth>=24) return false;
        switch (*p) {
            case '{': return object([&](const char*){return skip(depth+1);});
            case '[': return array([&](){return skip(depth+1);});
            case '"': return string();
            case 't': return literal("true");
            case 'f': return literal("false");
            case 'n': return literal("null");
            default: return number();
        }
    }
    bool hardcore(Card &c) {
        if (literal("null")) return true;
        return object([&](const char *k){
            if (!strcmp(k,"mode")) return integer(c.mode,6);
            if (!strcmp(k,"dead")) return boolean(c.dead);
            if (!strcmp(k,"plus")) return boolean(c.plus);
            if (!strcmp(k,"deaths")) return integer(c.deaths);
            return skip();
        });
    }
    bool common(const char *k, Member &m) {
        if (!strcmp(k,"name")) return string(m.name,sizeof m.name);
        if (!strcmp(k,"role")) return string(m.role,sizeof m.role);
        if (!strcmp(k,"mjob")) return integer(m.job,22);
        if (!strcmp(k,"sjob")) return integer(m.sub,22);
        if (!strcmp(k,"level")) return integer(m.level,99);
        return skip();
    }
    bool card(Card &c) {
        return object([&](const char *k){
            if (!strcmp(k,"world")) return string(c.world,sizeof c.world);
            if (!strcmp(k,"mlvl")) return integer(c.level,99);
            if (!strcmp(k,"slvl")) return integer(c.subLevel,99);
            if (!strcmp(k,"hp")) return integer(c.hp);
            if (!strcmp(k,"mp")) return integer(c.mp);
            if (!strcmp(k,"rank")) return integer(c.rank);
            if (!strcmp(k,"quests")) return integer(c.quests);
            if (!strcmp(k,"_synced")) return integer(c.synced,9999999999LL);
            if (!strcmp(k,"hardcore")) return hardcore(c);
            if (!strcmp(k,"squad")) return array([&](){
                if (c.count>=MaxMates) return false;
                Member &m=c.mates[c.count++];
                return object([&](const char *key){ return common(key,m); });
            });
            return common(k,c);
        }) && c.name[0] && c.level && c.job;
    }
    bool extras(Stable &b) {
        int count=0;
        return array([&](){
            if (++count>192) return false;
            char key[18]{};
            int a=0;
            if (!object([&](const char *k){
                if (!strcmp(k,"key")) return string(key,sizeof key);
                if (!strcmp(k,"a")) return integer(a,2147483647);
                return skip();
            })) return false;
            if (!strcmp(key,"progress")) b.traits=a&7;
            return true;
        });
    }
    bool bird(Stable &b) {
        struct Field { const char *key; int &value; int limit; };
        const Field fields[]={
            {"stage",b.stage,7},{"day",b.day,65535},{"location",b.location,3},
            {"color",b.color,4},{"sex",b.sex,1},{"lockedPlan",b.plan,12},
            {"strength",b.strength,255},{"endurance",b.endurance,255},
            {"discernment",b.discernment,255},{"receptivity",b.receptivity,255},
            {"affection",b.affection,255},{"energy",b.energy,100},{"hunger",b.hunger,255}
        };
        unsigned seen=0;
        constexpr unsigned count=sizeof fields/sizeof fields[0];
        return object([&](const char *k){
            if (!strcmp(k,"name")) return !*b.owner && string(b.owner,sizeof b.owner) && *b.owner;
            if (!strcmp(k,"firstName")) return string(b.first,sizeof b.first);
            if (!strcmp(k,"lastName")) return string(b.last,sizeof b.last);
            if (!strcmp(k,"extras")) return extras(b);
            for (unsigned i=0;i<count;++i) if (!strcmp(k,fields[i].key)) {
                if (seen&(1u<<i)) return false;
                seen|=1u<<i;
                return integer(fields[i].value,fields[i].limit);
            }
            if (!strcmp(k,"enabled")) { seen|=1u<<count; return boolean(b.enabled); }
            if (!strcmp(k,"at")) { seen|=2u<<count; return integer(b.at,1LL<<40); }
            if (!strcmp(k,"conditions")) { seen|=4u<<count; return integer(b.conditions,0xffffffffu); }
            return skip();
        }) && seen==(8u<<count)-1 && (!b.stage || b.day);
    }
    bool finished() { space(); return p==end; }
public:
    Reader(const char *s, size_t n):p(s),end(s+n) {}
    bool claimed() {
        bool ok=false;
        return object([&](const char *k){ return !strcmp(k,"ok") ? boolean(ok) : strcmp(k,"error") && skip(); })
            && ok && finished();
    }
    // Caller supplies empty staging storage, committed only on success.
    bool readStable(Stable &b,const char *owner) {
        bool seen=false;
        return object([&](const char *k){
            if (!strcmp(k,"error")) return false;
            if (!strcmp(k,"now")) return integer(b.now,1LL<<40);
            if (!strcmp(k,"waiting")) return array([&](){ return ++b.waiting<=40 && skip(); });
            if (strcmp(k,"char")) return skip();
            if (seen) return false;
            seen=true;
            if (literal("null")) return true;
            b.reported=true;
            return bird(b) && b.matches(owner);
        }) && seen && finished();
    }
    bool read(Roster &out) {
        bool seen=false;
        return object([&](const char *k){
            if (!strcmp(k,"error")) return false;
            if (strcmp(k,"cards")) return skip();
            if (seen) return false;
            seen=true;
            return array([&](){
                if (out.count>=MaxCharacters) { out.limited=true; return skip(); }
                return card(out.cards[out.count++]);
            });
        }) && seen && finished();
    }
};
} // namespace xifo
