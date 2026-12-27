#pragma once
#include "pixels.hpp"
#include "stable_grid.hpp"

namespace xifo {
namespace stablegrid {
inline void blit(Screen s,int left,int top,int x,int y,const Sprite& sprite) {
    const uint8_t *src=sprite.data;
    int u=0,v=0;
    while(v<sprite.h) {
        const unsigned run=*src++;
        int n=int(run&127u)+1;
        if(run&128u) {
            u+=n;
            v+=u/sprite.w;
            u%=sprite.w;
            continue;
        }
        while(n-- > 0) {
            const auto color=sprite.palette[*src++];
            // Hearts and glints can cross the top edge of the app's viewport.
            if(unsigned(x+u)<200 && unsigned(y+v)<116)
                s.dot(left+x+u,top+y+v,color);
            if(++u==sprite.w) { u=0; ++v; }
        }
    }
}
} // namespace stablegrid

// 200 x 116, with the same idle clock, poses and appearance flags as the app.
// Only the frame advances locally. Growth and color come from the paired sheet.
inline void stablePortrait(Screen s,int x,int y,int stage,int color,int traits,unsigned frame=0) {
    namespace art=stablegrid;
    if(stage<0 || stage>7) stage=0;
    if(color<0 || color>4) color=0;
    const int tick=int(frame%unsigned(art::frameCount));
    for(int i=art::offsets[tick];i<art::offsets[tick+1];++i) {
        const auto& p=art::layers[i];
        const int dx=p.x,dy=p.y;
        if(p.sheet>=0) {
            if(stage==0 && p.sheet==art::heartSheet) continue;
            art::blit(s,x,y,dx,dy,art::sheets[p.sheet][p.index]);
            continue;
        }
        const auto *sprites=stage<2?art::nest:stage==2?art::chick:
                            stage==3?art::adolescent:art::adult;
        art::blit(s,x,y,dx,dy,sprites[4*(stage<2?stage:color)+p.index]);
        if(stage>=4) {
            for(int bit=0;bit<3;++bit) {
                if(!(traits&(1<<bit))) continue;
                const auto& m=art::marks[p.index][bit];
                art::blit(s,x,y,dx+m.x,dy+m.y,art::traits[m.index+color*m.stride]);
            }
        }
    }
}
} // namespace xifo
