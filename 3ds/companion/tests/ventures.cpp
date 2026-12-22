// Offline tests run in a fresh temporary directory with the paired app headers.
#include "ui.hpp"
#include "ventures.hpp"
#include <assert.h>
#include <stdio.h>
using namespace xifo;

namespace {
constexpr int64_t now=1760000000000LL;
uint8_t top[400*240*3+2], lower[320*240*3+2];
Card roster{};
void render(const Ventures &v,const Card *c,int64_t at,const char *file=nullptr) {
    Screen t{top+1,400}, b{lower+1,320};
    t.sky(); b.sky(); b.button(6,6,308,36,"VENTURES",true);
    v.top(t,c,at);
    v.bottom(b,c,at);
    assert(!top[0] && !top[sizeof(top)-1] && !lower[0] && !lower[sizeof(lower)-1]);
    if (file) {
        FILE *fp=fopen(file,"wb");
        assert(fp);
        assert(fwrite(top+1,1,sizeof(top)-2,fp)==sizeof(top)-2);
        assert(fwrite(lower+1,1,sizeof(lower)-2,fp)==sizeof(lower)-2);
        assert(!fclose(fp));
    }
}
void launch(Ventures &v,const Card *c,int duration) {
    v.key(Key::X,c,now);
    assert(v.page==Ventures::Page::Route);
    for (int i=0;i<duration;i++) v.key(Key::Down,c,now);
    v.key(Key::A,c,now);
    assert(!v.data.size);
    v.key(Key::A,c,now);
    assert(v.data.size && v.page==Ventures::Page::Away);
}

void trial(bool images) {
    Ventures v{};
    assert(v.load("test-ventures-journal.dat"));
    for (int i=1;i<6;i++) v.touch(50+(i%2)*155,61+i/2*41,nullptr,now);
    assert(v.num(nullptr)==6);
    render(v,nullptr,now,images?"party.bgr":nullptr);
    launch(v,nullptr,0);
    assert(v.report(now-100).seconds==0);
    v.key(Key::X,nullptr,now+7000);
    assert(v.data.chain==1);
    render(v,nullptr,now+39000,images?"away.bgr":nullptr);
    Ventures again{};
    assert(again.load("test-ventures-journal.dat"));
    assert(again.data.size==6);
    auto r=again.report(now+60000);
    assert(r.done && r.xp==50 && r.kills==5);
    render(again,nullptr,now+60000,images?"report.bgr":nullptr);
    assert(again.collect(now+60000) && !again.collect(now+61000));
    assert(again.data.returned==1 && again.member(nullptr,1).xp==50);
    assert(again.data.bankGil==unsigned(r.gil) && again.data.bankItems==unsigned(r.items));
    assert(again.load("test-ventures-journal.dat") && !again.data.size);
    FILE *bad=fopen("test-ventures-journal.dat.alt","wb");
    assert(bad && fputs("torn",bad)>=0 && !fclose(bad));
    assert(again.load("test-ventures-journal.dat") && again.data.returned==1);
    bad=fopen("test-ventures-journal.dat","wb");
    assert(bad && fputs("torn",bad)>=0 && !fclose(bad));
    assert(!again.load("test-ventures-journal.dat") && again.locked);
    assert(!again.depart(nullptr,now));
}

void progression() {
    int camps=0;
    for (int lv=1;lv<=75;lv++) {
        int ix=0;
        int n=Ventures::routes(lv,0,ix);
        assert(n);
        for (int r=0;r<n;r++) {
            Ventures::routes(lv,r,ix);
            auto &k=venture_data::camps[ix];
            assert(k.lo<=lv && lv<=k.hi && k.solo==(lv<10));
        }
    }
    for (int i=0;i<venture_data::count;i++) {
        auto &k=venture_data::camps[i];
        for (int duration=1;duration<=5;duration++) {
            Ventures v{};
            v.volunteersLevel=k.lo;
            int ix=0;
            int n=Ventures::routes(k.lo,0,ix);
            launch(v,nullptr,duration);
            for (int r=0;r<n;r++) {
                Ventures::routes(k.lo,r,ix);
                if (ix==i) {
                    snprintf(v.data.camp,sizeof v.data.camp,"%s",k.id);
                    if (duration==1) ++camps;
                    break;
                }
            }
            auto end=now+1000LL*v.times[duration];
            const auto report=v.report(end);
            assert(report.done && report.kills==report.planned);
            assert(report.xp==3000*(v.times[duration]/3600));
            assert(v.collect(end));
            assert(v.data.log[0].level>=k.lo && v.data.log[0].level<=75);
        }
    }
    assert(camps==venture_data::count);
    Ventures::Entry cap{1,1,75,0};
    assert(Ventures::leveled(cap,36000).xp==0);
}

void teams() {
    roster.count=18;
    strcpy(roster.name,"Player");
    for (int i=0;i<18;i++) {
        auto &m=roster.mates[i];
        snprintf(m.name,sizeof m.name,"Squad%d",i);
        m.level=55-i;
        m.job=i+1;
    }
    Ventures v{};
    v.key(Key::Y,&roster,now);
    assert(v.cursor==6);
    v.key(Key::Y,&roster,now);
    v.touch(213,142,&roster,now);
    assert(v.cursor==17 && v.minimum(&roster)==38);
    launch(v,&roster,1);
    const auto mid=v.report(now+1900000);
    v.key(Key::B,&roster,now+1900000);
    assert(v.page==Ventures::Page::Recall);
    v.key(Key::A,&roster,now+1900000);
    auto final=v.report(now+999999999);
    assert(final.done && final.kills==mid.kills && final.items==mid.items && final.xp==mid.xp);
    assert(v.collect(now+1900000) && v.data.log[1].job==18);
    roster.dead=true;
    assert(!v.real(&roster));
    roster.dead=false;
    uint32_t seed=539001;
    for (int i=0;i<10000;i++) {
        seed=Ventures::mix(seed);
        const int64_t at=now+int64_t(i)*30000;
        const Card *c=(seed&1)?&roster:nullptr;
        v.touch(int(seed%360)-20,int((seed>>9)%300)-30,c,at);
        if (!(i%100)) render(v,c,at);
        assert(v.data.size>=0 && v.data.size<=6);
    }
}
}

int main(int argc,char **) {
    trial(argc>1);
    progression();
    teams();
    puts("PASS: Ventures camps, trial, all timers, party, SD recovery, recall, collection and 10000 touches");
}
