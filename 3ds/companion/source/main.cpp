#include "network.hpp"
#include "ui.hpp"
#include <sys/stat.h>

using namespace xifo;
namespace {
constexpr const char *preferences="sdmc:/3ds/XIFO/preferences.txt";
constexpr const char *linkFile="sdmc:/3ds/XIFO/armory.key";
constexpr const char *localFile="sdmc:/3ds/xinet/xifo-roster.txt";
Network network;
View view;
bool keyboard(char *buf, size_t n, bool pairing) {
    SwkbdState kb;
    swkbdInit(&kb,SWKBD_TYPE_QWERTY,2,pairing ? 6 : int(n)-1);
    swkbdSetHintText(&kb,pairing ? "Six-character Armory code" : "Part of the zone name");
    if (pairing) {
        swkbdSetPasswordMode(&kb,SWKBD_PASSWORD_HIDE_DELAY);
        swkbdSetValidation(&kb,SWKBD_FIXEDLEN,0,0);
    }
    return swkbdInputText(&kb,buf,n)==SWKBD_BUTTON_CONFIRM;
}
void action(Action a) {
    char buf[31]{};
    switch (a) {
        case Action::OpenLocal: {
            if (network.busy()) break;
            view.closeLocal();
            view.local=readSnapshot(localFile,view.snapshot);
            struct stat st{};
            if (view.local==Local::Loaded && stat(localFile,&st)==0) view.modified=st.st_mtime;
            break;
        }
        case Action::Search:
            if (keyboard(buf,sizeof buf,false)) view.search(buf);
            break;
        case Action::Refresh:
            if (network.paired()) network.start(nullptr);
            else if (keyboard(buf,sizeof buf,true)) network.start(buf);
            break;
        case Action::Stable:
            if (view.hasStable()) network.startStable(view.selected);
            break;
        case Action::Forget: network.forget(); break;
        default: break;
    }
    wipe(buf,sizeof buf);
}
void input(u32 keys) {
    if (keys&KEY_TOUCH) {
        touchPosition p{};
        hidTouchRead(&p);
        action(view.touch(p.px,p.py));
        return;
    }
    struct Binding { u32 bit; Key key; };
    static constexpr Binding bindings[]={
        {KEY_L,Key::Previous},{KEY_R,Key::Next},{KEY_SELECT,Key::Select},
        {KEY_LEFT,Key::Left},{KEY_RIGHT,Key::Right},{KEY_UP,Key::Up},{KEY_DOWN,Key::Down},
        {KEY_A,Key::A},{KEY_B,Key::B},{KEY_X,Key::X},{KEY_Y,Key::Y}
    };
    for (auto b:bindings) if (keys&b.bit) { action(view.key(b.key)); return; }
}
void render() {
    view.status=network.status==State::Waiting && network.paired() ? "LINKED  /  PRESS A TO REFRESH" :
        network.status==State::Loaded && !network.kept ? "ARMORY SNAPSHOT  /  LINK NOT SAVED" : message(network.status);
    view.busy=network.busy();
    view.paired=network.paired();
    view.stableError=network.stableStatus==State::Loaded ? nullptr : message(network.stableStatus);
    if (!view.hasStable()) view.inStable=false;
    view.top({gfxGetFramebuffer(GFX_TOP,GFX_LEFT,nullptr,nullptr),400});
    view.bottom({gfxGetFramebuffer(GFX_BOTTOM,GFX_LEFT,nullptr,nullptr),320});
    gfxFlushBuffers();
    gfxSwapBuffers();
}
}

int main() {
    gfxInitDefault();
    const bool mounted=R_SUCCEEDED(romfsInit());
    mkdir("sdmc:/3ds",0777);
    mkdir("sdmc:/3ds/XIFO",0777);
    if (!view.prefs.read(preferences)) view.openSettings();
    view.fishing.begin("sdmc:/3ds/XIFO/fishing.sav");
    view.ventures.load("sdmc:/3ds/XIFO/ventures.dat");
    view.roster=&network.roster;
    view.stable=&network.stable;
    bool linked=network.recall(linkFile);
    hidSetRepeatParameters(22,6);
    int frame=0, saveAfter=0;
    while (aptMainLoop()) {
        const bool updated=network.poll();
        if (updated) {
            if (!view.card()) view.selected=0;
            if (view.page>=view.pageCount()) view.page=0;
        }
        hidScanInput();
        view.advance(int64_t(osGetTime())-2208988800000LL-900000LL*view.prefs.offset);
        const u32 keys=hidKeysDown() | (hidKeysDownRepeat() & (KEY_LEFT|KEY_RIGHT|KEY_UP|KEY_DOWN));
        if (keys&KEY_START) break;
        if (keys) input(keys);
        // Ask the Armory once, and only when the player opens a page that shows it.
        if (linked && !view.setting && (view.tab==1 || view.tab==2)) {
            linked=false;
            if (network.paired()) network.start(nullptr);
        }
        if (view.save && keys) saveAfter=45;
        if (view.save && !view.setting && saveAfter && --saveAfter==0) {
            view.diskError=!view.prefs.write(preferences);
            view.save=view.diskError;
        }
        if (keys || updated || frame%(view.tab>=4 ? 2 : view.inStable ? 5 : 12)==0) render();
        frame=(frame+1)%60;
        gspWaitForVBlank();
    }
    // Flush any pending preferences, never a cancelled offset edit.
    if (view.setting) view.prefs.offset=view.oldOffset;
    if (view.save) view.prefs.write(preferences);
    view.closeLocal();
    network.shutdown();
    if (mounted) romfsExit();
    gfxExit();
    return 0;
}
