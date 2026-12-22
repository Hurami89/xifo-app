// Offline behavioral checks. Build against the generated tables, run in scratch.
#include "fishing.hpp"
#include <assert.h>
using xifo::Fishing;
namespace d=xifo::fishdata;
static unsigned char top[400*240*3],bottom[320*240*3];

static void dump(const char *path,unsigned char *p,size_t n) {
    FILE *f=fopen(path,"wb");
    assert(f && fwrite(p,1,n,f)==n && !fclose(f));
}

static void rules() {
    FILE *f=fopen("fishing-parity.bin","wb");
    assert(f);
    const int levels[]={0,11,37,75,110};
    for(const auto &species : d::fish) for(const auto &rod : d::rods) {
        for(int level:levels) for(int crit=0;crit<=1;crit++) {
            xifo::angling::Fight p{};
            p.configure(species,rod,level,crit!=0);
            const int record[]={xifo::angling::loss(species,rod,level),p.maxHp,p.hit,p.heal,
                                p.regen,p.every,p.window};
            for(int v:record) {
                unsigned u=unsigned(v)&65535u;
                assert(fputc(int(u&255),f)!=EOF && fputc(int(u>>8),f)!=EOF);
            }
        }
    }
    assert(!fclose(f));
}

int main(int argc,char **) {
    rules();
    const char *path="fishing-test.sav";
    remove(path);
    remove("fishing-test.sav.bak");
    const int64_t initial=1797811200000LL;
    Fishing session;
    session.begin(path);
    session.tick(initial);
    assert(session.book.zone().id==231 && session.book.tackle().id==17396);
    assert(session.compatible()>=1 && session.book.pole().id==17391);
    session.top({top,400}); session.bottom({bottom,320});
    if(argc>1) {
        dump("fishing-top.raw",top,sizeof(top));
        dump("fishing-bottom.raw",bottom,sizeof(bottom));
    }
    session.touch(297,66);
    assert(session.book.area==(d::defaultZone+1)%d::zoneCount);
    session.touch(17,66);
    assert(session.book.area==d::defaultZone);
    session.key('D'); session.key('D'); session.key('R');
    assert(session.book.rod!=d::defaultRod);
    session.key('L'); session.key('D'); session.key('L');
    assert(session.book.baitPick!=d::defaultBait);
    session.key('R');
    session.touch(158,199);
    assert(session.casting && session.book.automatic && !session.diskError);
    Fishing restored;
    restored.begin(path);
    restored.tick(initial+100);
    assert(restored.casting && restored.hooked==session.hooked && restored.bite==session.bite);
    int64_t at=initial+72*3600000LL;
    for(int i=0;i<500;i++) {
        restored.tick(at);
        if(!restored.replay) break;
    }
    assert(!restored.replay && restored.wonSinceOpen>500 && restored.book.seen()>1);
    assert(!restored.diskError && restored.book.skill>0);
    restored.key('B');
    assert(!restored.casting && !restored.book.resume);
    Fishing stopped;
    stopped.begin(path);
    stopped.tick(at+1000);
    assert(!stopped.casting && stopped.book.seen()==restored.book.seen());
    for(int i=0;i<d::fishCount;i++)
        assert(stopped.book.catches[i]==restored.book.catches[i]);
    stopped.key('Y');
    assert(!stopped.book.automatic);
    int wins=0;
    for(int attempt=0;attempt<40;attempt++) {
        stopped.key('A');
        assert(stopped.casting);
        for(int step=0;step<300 && stopped.casting;step++) {
            at+=250;
            stopped.tick(at);
            if(stopped.answerable()) stopped.key(stopped.side<0?'L':'R');
        }
        assert(!stopped.casting);
        if(stopped.caught) ++wins;
    }
    assert(wins>0);
    stopped.key('A');
    stopped.tick(at+600000);
    assert(!stopped.casting); // a missed manual fight must never auto-recast
    stopped.key('X');
    assert(stopped.log);
    for(int i=0;i<20;i++) {
        stopped.key('R');
        stopped.top({top,400});
        stopped.bottom({bottom,320});
    }
    stopped.key('B');
    assert(!stopped.log);
    // Every zone and subpool has a valid table and geometry.
    int spots=0;
    for(int i=0;i<d::zoneCount;i++) {
        stopped.book.area=i;
        stopped.top({top,400});
        for(int p=0;p<stopped.book.zone().count;p++) {
            stopped.book.place=p;
            ++spots;
            for(int j=0;j<d::baitCount;j++) {
                stopped.book.baitPick=j;
                stopped.pick();
                assert(stopped.hooked>=-1 && stopped.hooked<d::fishCount);
            }
        }
        stopped.book.place=0;
    }
    auto good=stopped.book.serial;
    FILE *fp=fopen(good%2?path:"fishing-test.sav.bak","wb");
    assert(fp && fputs("XF2 12345",fp)>=0 && !fclose(fp));
    Fishing recovery;
    recovery.begin(path);
    assert(recovery.book.serial==good-1);
    remove(path); remove("fishing-test.sav.bak");
    printf("PASS: %d fishing spots, %d automatic catches, %d manual wins, save recovery\n",
           spots,restored.wonSinceOpen,wins);
}
