#include "ui.hpp"
#include "network.hpp"
#include <assert.h>
#include <string>
using namespace xifo;

static Roster roster;
static uint8_t upper[400*240*3], lower[320*240*3];

static void checkWeather(FILE *parity) {
    const int64_t epoch=1000LL*BASE;
    const Clock d=clockAt(epoch-1);
    assert(d.day==-1 && d.hour==23 && d.minute==59 && d.weekday==7);
    assert(clockAt(epoch).day==0 && clockAt(epoch).minute==0);
    assert(clockAt(epoch+DAY_MS-1).hour==23 && clockAt(epoch+DAY_MS).hour==0);
    assert(clockAt(epoch+DAY_MS/1440).minute==1);
    int rolls=0;
    assert(weatherMinute(epoch-1)==0 && weatherMinute(epoch+2399)==0 && weatherMinute(epoch+2401)==1);
    for (int first : {0,228000}) for (int z=0;z<zoneCount;++z) for (int i=first;i<first+CYCLE;++i) {
        const Odds variants[]={forecast(z,i), forecast(z,i,2), forecast(z,i,23)};
        for (const Odds &o : variants) {
            int total=0;
            assert(o.count>=1 && o.count<=20);
            for (int j=0;j<o.count;++j) {
                const Chance &c=o.items[j];
                assert(c.wx>=0 && c.wx<20);
                assert(c.pct>0 && (!j || c.pct<=o.items[j-1].pct));
                total+=c.pct;
            }
            assert(total==100);
            if (parity) {
                fputc(o.count,parity);
                for (int j=0;j<o.count;++j) { fputc(o.items[j].wx,parity); fputc(o.items[j].pct,parity); }
            }
            ++rolls;
        }
    }
    for (int day=-84;day<84;++day) {
        const Moon m=moon(day);
        assert(m.percent>=0 && m.percent<=100 && m.phase>=0 && m.phase<8);
        assert(m.percent==moon(day+84).percent && m.phase==moon(day+84).phase);
        if (parity) { fputc(m.phase,parity); fputc(m.percent,parity); }
    }
    printf("PASS: %d weather checks, UTC day boundaries and 168 lunar days\n",rolls);
}

static void checkArmory() {
    char code[]="a23bcz", bad[]="0IO11A";
    assert(normalizeCode(code) && !strcmp(code,"A23BCZ") && !normalizeCode(bad));
    const char valid[]=R"({"ok":true,"names":["Sample"]})";
    assert(Reader(valid,strlen(valid)).claimed());
    const char invalid[]=R"({"error":"expired"})";
    assert(!Reader(invalid,strlen(invalid)).claimed());
    auto read=[](const std::string &s) {
        wipe(&roster,sizeof roster);
        return Reader(s.data(),s.size()).read(roster);
    };
    assert(!read("{}") && !read(R"({"cards":null})"));
    assert(!read(R"({"cards":[],"cards":[]})"));
    assert(!read(R"({"cards":[{"mjob":80}]})"));
    assert(!read(R"({"cards":[{"name":"Bad","mlvl":3,"mjob":1,"hardcore":{"mode":999}}]})"));
    assert(!read(R"({"cards":[],"x":1e+})") && !read(R"({"cards":[],"x":"\uEEEE\q"})"));
    assert(!read(R"({"cards":[],"x":)" + std::string(30,'[') + "0" + std::string(30,']') + "}"));
    assert(read(R"({"cards":[],"pending":[],"market":null})") && !roster.count);
    std::string card=R"({"name":"Sample","world":"Test world","mjob":4,"sjob":3,"mlvl":75,"slvl":37,"hp":980,"mp":1080,"rank":8,"quests":96,"hardcore":{"mode":6,"plus":true,"dead":false,"deaths":0},"_synced":1729998500,"squad":[)";
    const char *names[]={"Alpha","Bravo","Charlie","Delta","Echo"};
    for (int i=0;i<18;++i) {
        if (i) card+=",";
        card+=std::string("{\"name\":\"")+names[i%5]+"\",\"mjob\":"+std::to_string(1+i)+",\"sjob\":6,\"level\":72,\"role\":\"Test role\"}";
    }
    card+="]}";
    std::string tooMany="{\"cards\":[";
    for (int i=0;i<=MaxCharacters;++i) tooMany+=(i?",":"")+card;
    assert(read(tooMany+"]}") && roster.limited && roster.count==MaxCharacters);
    const std::string response="{\"cards\":["+card+"],\"pending\":[],\"market\":{\"on\":[[1,2,3,4]],\"info\":[0.3,-0.4e2,true,false,null,\"abc\\u00ff\"]}}";
    for (size_t end=0; end<response.size(); ++end) assert(!read(response.substr(0,end)));
    assert(read(response) && roster.count==1);
    const auto &c=roster.cards[0];
    assert(c.count==18 && c.mates[17].job==18 && c.level==75 && c.subLevel==37);
    assert(!strcmp(c.modeLabel(),"Era+") && !strcmp(job(c.job),"BLM"));
    puts("PASS: Armory, 18 squad slots, invalid JSON, limits and truncations");
}

static void checkLocal() {
    View v;
    v.tab=1;
    const char *file="local.txt";
    assert(v.touch(60,198)==Action::OpenLocal);
    assert(readSnapshot(file,v.snapshot)==Local::Missing);
    auto load=[&](const std::string &s) {
        FILE *f=fopen(file,"wb"); assert(f);
        assert(fwrite(s.data(),1,s.size(),f)==s.size()); fclose(f);
        v.local=readSnapshot(file,v.snapshot);
        return v.local==Local::Loaded;
    };
    std::string valid="XIFO1\nSample|22|6|1|0\n";
    assert(load(valid) && v.card() && !strcmp(v.card()->modeLabel(),"Era+") && !v.card()->count);
    for (int i=0;i<18;++i) valid+="Mate|1|99\n";
    assert(load(valid) && v.card()->count==18 && v.card()->mates[17].level==99);
    assert(v.key(Key::A)==Action::OpenLocal);
    v.top({upper,400}); v.bottom({lower,320});
    v.touch(135,14); v.key(Key::Up);
    assert(v.tab==2 && v.page==3);
    v.top({upper,400}); v.bottom({lower,320});
    assert(v.touch(61,199)==Action::None && !v.card() && v.local==Local::Closed);
    assert(v.key(Key::X)==Action::OpenLocal);
    assert(load("XIFO1\nDemo|1|4|1|1\nA|22|0\n") && v.card()->dead && v.card()->plus);
    assert(!load(valid+"Extra|1|4\n") && !v.card() && !v.snapshot.name[0]);
    assert(!load("XIFO1\nDemo|0|0|0|0\n") && !load("XIFO1\nDemo|23|0|0|0\n"));
    assert(!load("XIFO1\nDemo|1|5|0|0\n") && !load("XIFO1\nDemo|1|1|1|0\n"));
    assert(!load("XIFO1\nDemo|1|3|0|0\nA|1|-1\n") && !load("XIFO1\nDemo|1|3|0|0\nA|1|100\n"));
    assert(!load("XIFO1\nDemo|1|0|0|1") && !load("XIFO2\nDemo|1|0|0|1\n"));
    assert(!load(std::string(1025,'x')) && !load(valid+std::string(1,'\0')));
    assert(!fake::posts && !fake::gets);
    puts("PASS: offline SD import, bounds, roles, navigation and no Armory traffic");
}

static void checkNetwork() {
    static Network n;
    char code[]="ab2345";
    n.start(code);
    assert(n.busy() && !n.poll() && n.busy() && !n.paired());
    assert(n.poll(true) && n.paired() && n.roster.count==1 && n.status==State::Loaded);
    assert(fake::posts==1 && fake::gets==1);
    fake::result=CURLE_PEER_FAILED_VERIFICATION;
    n.start(nullptr);
    assert(n.poll(true) && n.status==State::Tls && n.roster.count==1 && n.paired());
    fake::result=CURLE_OK;
    fake::status=302;
    n.start(nullptr);
    assert(n.poll(true) && n.status==State::Offline && n.roster.count==1);
    fake::status=200;
    fake::me.assign(6*1024*1024+1,'x');
    n.start(nullptr);
    assert(n.poll(true) && n.status==State::TooLarge && n.roster.count==1);
    fake::status=403;
    n.start(nullptr);
    assert(n.poll(true) && n.status==State::Offline && n.paired());    // not the Armory's own answer
    fake::me=R"({"error":"unpaired"})";
    n.start(nullptr);
    assert(n.poll(true) && n.status==State::Forgotten && !n.paired() && !n.roster.count);
    fake::status=200;
    fake::claim=R"({"error":"invalid"})";
    n.start(code);
    assert(n.poll(true) && n.status==State::Rejected && !n.paired());
    assert(fake::posts==2 && fake::gets==6);
    n.shutdown();
    puts("PASS: simulated transport, timeout, TLS settings, oversized body, refresh and revocation");
}

static bool there(const char *path) {
    FILE *f=fopen(path,"rb");
    if (f) fclose(f);
    return f!=nullptr;
}

static void checkLink() {
    const char *file="armory.key", *next="armory.key.new";
    const char *key="abababababababababababababababab";
    char code[]="ab2345", back[33]{};
    const std::string cards=R"({"cards":[{"name":"Sample","mlvl":72,"mjob":1}]})";
    fake::status=200; fake::result=CURLE_OK; fake::me=cards; fake::claim=R"({"ok":true})";
    {
        Network n;
        assert(!n.recall(file) && !n.paired());
        n.start(code);
        assert(n.poll(true) && n.paired() && n.kept && there(file) && !there(next));
        n.shutdown();                       // leaving the app keeps the link
        assert(!n.paired() && there(file));
    }
    {
        FILE *f=fopen(file,"rb"); assert(f);
        char raw[128]{}; const size_t size=fread(raw,1,sizeof raw,f); fclose(f);
        assert(size==68 && std::string(raw,size).find("abab")==std::string::npos);
    }
    {
        Network n;                          // the next start needs no code
        const int posts=fake::posts;
        assert(n.recall(file) && n.paired() && n.status==State::Waiting && !n.roster.count);
        n.start(nullptr);
        assert(n.poll(true) && n.status==State::Loaded && n.roster.count==1 && fake::posts==posts);
        fake::result=CURLE_SSL_CONNECT_ERROR;
        n.start(nullptr);
        assert(n.poll(true) && n.paired() && there(file));
        fake::result=CURLE_OK;
        n.shutdown();
    }
    const u64 own=fake::console;
    fake::console=99;                       // the card in another console
    { Network n; assert(!n.recall(file) && !n.paired() && there(file)); }
    fake::console=0;                        // a console that gives no hash
    assert(!SavedLink::load(file,back) && !SavedLink::save("other.key",key) && !there("other.key"));
    fake::console=own;
    assert(SavedLink::load(file,back) && !strcmp(back,key));
    assert(!SavedLink::save(file,"short") && !SavedLink::save(file,"ABABABABABABABABABABABABABABABAB"));
    assert(SavedLink::save(file,key));      // over an older one
    for (int i=0;i<68;++i) {                // any changed byte
        FILE *f=fopen(file,"rb"); assert(f);
        unsigned char raw[68]; assert(fread(raw,1,68,f)==68); fclose(f);
        raw[i]^=1;
        f=fopen("bent.key","wb"); assert(f); fwrite(raw,1,68,f); fclose(f);
        assert(!SavedLink::load("bent.key",back));
    }
    assert(!rename(file,next));             // stopped halfway through a save
    { Network n; assert(n.recall(file) && n.paired()); n.forget(); assert(!n.paired() && !there(file) && !there(next)); }
    assert(SavedLink::save(file,key));
    {
        Network n;                          // unlinked in the launcher
        assert(n.recall(file));
        fake::status=403; fake::me=R"({"error":"unpaired"})";
        n.start(nullptr);
        assert(n.poll(true) && n.status==State::Forgotten && !n.paired() && !there(file));
        n.shutdown();
    }
    puts("PASS: saved link, other console, changed bytes, stopped save, forget and revocation");
}

static void render(View &view, int index, bool preview) {
    view.top({upper,400});
    view.bottom({lower,320});
    assert(upper[0] && lower[0]);
    if (preview) {
        char path[40]; snprintf(path,sizeof path,"display-%d.bgr",index);
        FILE *f=fopen(path,"wb"); assert(f);
        fwrite(upper,1,sizeof upper,f);
        fwrite(lower,1,sizeof lower,f);
        fclose(f);
    }
}

static void checkStable(bool preview) {
    // Hearts and sparkles may leave the stall. They must never cross its frame.
    memset(upper,0,sizeof upper);
    for (int tick=0;tick<stablegrid::frameCount;++tick)
        stablePortrait({upper,400},13,44,4,0,7,unsigned(tick));
    for (int x=0;x<400;++x) for (int y=0;y<240;++y) {
        if (x>=13 && x<213 && y>=44 && y<160) continue;
        const uint8_t *p=upper+3*(x*240+239-y);
        assert(!p[0] && !p[1] && !p[2]);
    }
    const std::string sample=R"({
        "now":1760104520,"waiting":[{"action":"watch"}],"results":[],"notes":[],
        "char":{"name":"Sample","at":1760103200,"enabled":true,"firstName":"Sunny","lastName":"Sky",
            "stage":4,"day":42,"location":1,"color":0,"sex":1,"strength":140,"endurance":224,
            "discernment":91,"receptivity":132,"affection":246,"energy":78,"hunger":151,
            "conditions":16,"lockedPlan":11,"foods":[{"id":4545,"count":2}],
            "extras":[{"key":"progress","a":7,"b":0,"c":0,"label":""},{"key":"shop","a":4545}]}})";
    const auto read=[](const std::string &json){
        Stable b;
        return Reader(json.data(),json.size()).readStable(b,"sample");
    };
    assert(read(sample) && read(R"({"char":null})"));
    for (size_t i=0;i<sample.size();++i) assert(!read(sample.substr(0,i)));
    assert(!read("{}") && !read(sample+"x") && !read(R"({"char":null,"error":"forbidden"})"));
    assert(!read(R"({"char":null,"char":null})") && !read(R"({"char":{"name":"Sample"}})"));
    const auto replace=[&](const char *what,const char *with){
        return std::string(sample).replace(sample.find(what),strlen(what),with);
    };
    assert(!read(replace("Sample","Other")) && !read(replace("Sample","Samplex")));
    assert(!read(replace("\"stage\":4","\"stage\":8")) && !read(replace("\"energy\":78","\"energy\":101")));
    assert(!read(replace("\"color\":0","\"color\":5")) && !read(replace("\"day\":42","\"day\":0")));
    assert(!read(replace("\"a\":7","\"a\":2147483648")) && !read(replace("\"lockedPlan\":11","\"lockedPlan\":13")));
    static Network n;
    static View v;
    v.tab=1; v.roster=&n.roster; v.stable=&n.stable;
    assert(v.key(Key::B)==Action::None && !v.inStable);
    n.startStable(0); assert(!n.busy());
    fake::status=200; fake::result=CURLE_OK; fake::claim=R"({"ok":true})";
    fake::me=R"({"cards":[{"name":"Other","mlvl":1,"mjob":1},{"name":"Sample","mlvl":72,"mjob":1}]})";
    char code[]="AB2345";
    n.start(code); assert(n.poll(true) && n.paired() && n.roster.count==2);
    const int posts=fake::posts,gets=fake::gets;
    v.paired=true; v.key(Key::Right); assert(v.selected==1);
    v.local=Local::Loaded; assert(!v.hasStable() && v.key(Key::B)==Action::None);
    v.local=Local::Closed;
    Card &c=n.roster.cards[1];
    c.dead=true; n.startStable(1); assert(!n.busy() && !v.hasStable());
    c.dead=false; c.mode=6; n.startStable(1); assert(!n.busy() && !v.hasStable());
    c.plus=true; assert(v.hasStable());
    c.name[1]='&'; n.startStable(1); assert(!n.busy() && !v.hasStable());
    c.name[1]='a'; n.startStable(2); n.startStable(-1); assert(!n.busy());
    assert(v.touch(231,155)==Action::Stable && v.inStable);
    fake::stable=sample;
    n.startStable(v.selected); n.startStable(0); // a second request cannot change the target
    v.busy=n.busy(); assert(v.busy && !n.poll() && v.key(Key::A)==Action::None);
    assert(v.touch(44,200)==Action::None && !v.stablePanel().report);
    render(v,-1,false);
    assert(n.poll(true) && n.stableStatus==State::Loaded && n.roster.count==2 && fake::stableGets==1);
    v.busy=false;
    const Stable &b=n.stable;
    assert(b.reported && b.enabled && b.traits==7 && b.stage==4 && b.sex==1 && b.plan==11 && b.waiting==1);
    assert(b.hunger==151 && b.energy==78 && b.strength==140 && b.now-b.at==1320);
    render(v,6,preview);
    assert(v.key(Key::Left)==Action::None && v.selected==1);
    assert(v.touch(35,194)==Action::Stable && v.touch(250,197)==Action::None && !v.inStable);
    assert(v.key(Key::B)==Action::Stable && v.key(Key::B)==Action::None && !v.inStable);
    v.key(Key::Left); assert(!v.stablePanel().report); v.key(Key::Right);
    assert(v.key(Key::B)==Action::Stable);
    for (int stage=0;stage<=7;++stage) {
        n.stable.stage=stage;
        for (int color=0;color<5;++color) {
            n.stable.color=color;
            v.advance(v.now+937);
            render(v,-1,false);
        }
    }
    v.touch(135,14); assert(v.tab==2 && !v.inStable && v.key(Key::B)==Action::None);
    fake::stable=R"({"char":null,"now":42})";
    n.startStable(1); assert(!b.reported && n.poll(true) && n.stableStatus==State::Loaded && !b.reported);
    fake::stable=replace("\"enabled\":true","\"enabled\":false");
    n.startStable(1); assert(n.poll(true) && n.stableStatus==State::Loaded && b.reported && !b.enabled);
    fake::stable=replace("Sample","Other");
    n.startStable(1); assert(n.poll(true) && n.stableStatus==State::Unexpected && !b.reported);
    fake::status=503;
    n.startStable(1); assert(n.poll(true) && n.stableStatus==State::Unavailable);
    fake::result=CURLE_SSL_CONNECT_ERROR;
    n.startStable(1); assert(n.poll(true) && n.stableStatus==State::Tls && n.status==State::Loaded && n.paired());
    assert(n.roster.count==2 && !strcmp(c.name,"Sample"));
    fake::result=CURLE_OK; fake::status=403; fake::stable=R"({"error":"unpaired"})";
    n.startStable(1); assert(n.poll(true) && n.status==State::Forgotten && !n.paired() && !n.roster.count && !b.reported);
    assert(fake::posts==posts && fake::gets==gets && fake::stableGets==7);
    n.shutdown();
    puts("PASS: stable eligibility, bounded reports, authenticated GET, failures, controls and eight stages in five colors");
}

int main(int argc,char **) {
    const bool preview=argc>1;
    FILE *parity=fopen("parity.bin","wb"); assert(parity);
    checkWeather(parity);
    fclose(parity);
    checkArmory();
    checkLocal();
    checkNetwork();
    checkLink();
    checkStable(preview);
    View v;
    v.roster=&roster; v.paired=true; v.now=1730000000000LL;
    v.fishing.begin("test-fishing.sav");
    v.ventures.load("test-ventures.dat");
    v.status="ARMORY SNAPSHOT  /  LINKED";
    v.openSettings();
    v.touch(6,95); v.touch(135,95);
    assert(v.prefs.offset==-5);
    v.touch(80,165);
    assert(!v.setting && v.prefs.configured);
    v.search("rOnf"); assert(zones[v.prefs.zone].id==100);
    v.search("nomatch"); assert(v.noMatch);
    v.search("la theine"); assert(zones[v.prefs.zone].id==102);
    assert(v.prefs.write("prefs.txt"));
    Preferences back; assert(back.read("prefs.txt") && back.offset==-5 && back.zone==v.prefs.zone);
    v.touch(205,113); assert(v.dayDelta==1);
    v.touch(218,158); assert(v.dayDelta==0);
    assert(v.touch(50,157)==Action::Search);
    render(v,0,preview);
    v.touch(95,14); assert(v.tab==1 && v.key(Key::A)==Action::Refresh);
    render(v,1,preview);
    v.touch(135,14); assert(v.tab==2 && v.pageCount()==4);
    render(v,2,preview);
    v.touch(4,99); assert(v.page==3);
    assert(v.touch(240,200)==Action::OpenLocal && !v.askForget && v.key(Key::Y)==Action::OpenLocal);
    v.key(Key::X); assert(v.askForget && v.key(Key::B)==Action::None && !v.askForget);
    v.key(Key::Next); assert(v.tab==3);
    render(v,3,preview);
    for (int i=0;i<4;++i) {
        v.touch(280,64+42*i); assert(v.guide==i);
    }
    v.touch(244,22); assert(v.tab==4);
    v.advance(v.now); render(v,4,preview);
    v.key(Key::Next); assert(v.tab==5);
    for (int i=0;i<3;++i) {
        v.key(Key::Right); v.key(Key::A);
    }
    v.key(Key::X); v.key(Key::A); v.key(Key::A);
    v.now+=39000;
    render(v,5,preview);
    v.key(Key::Next); assert(v.tab==0);
    v.key(Key::Previous); assert(v.tab==5);
    v.touch(135,22); assert(v.tab==2);
    v.key(Key::X); assert(v.touch(202,155)==Action::Forget);
    v.busy=true; assert(v.key(Key::A)==Action::None);
    for (int i=0;i<10000;++i) {
        v.touch(i*139%320,i*57%240);
        if (i%37==0) render(v,-1,false);
        assert(v.tab>=0 && v.tab<6 && v.page>=0 && v.page<v.pageCount());
        assert(v.prefs.zone>=0 && v.prefs.zone<zoneCount && v.dayDelta>=0 && v.dayDelta<7);
    }
    puts("PASS: navigation, 10,000 touch inputs, preference persistence and both BGR8 framebuffers");
}
