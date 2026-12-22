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

// Bounded, forward-only reader for /me. Skip the large market, gear and bag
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
    bool finished() { space(); return p==end; }
public:
    Reader(const char *s, size_t n):p(s),end(s+n) {}
    bool claimed() {
        bool ok=false;
        return object([&](const char *k){ return !strcmp(k,"ok") ? boolean(ok) : strcmp(k,"error") && skip(); })
            && ok && finished();
    }
    // Caller supplies empty staging storage, committed only on success.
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
