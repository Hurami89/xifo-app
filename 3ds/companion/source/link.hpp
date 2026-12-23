#pragma once
#include <3ds.h>
#include <mbedtls/gcm.h>
#include <stdio.h>
#include "armory.hpp"

namespace xifo {
// The Armory link kept on the SD card, sealed to this console with AES-256-GCM.
// The sealing key comes from the console's unique hash, which no file on the card
// holds, so a copied card or a changed byte opens nothing. The six-character code
// is never kept. When the console cannot seal it, nothing is written at all.
class SavedLink {
    static constexpr unsigned char mark[8]={'X','I','F','O','L','N','K','1'};
    static constexpr size_t nonceSize=12, keySize=32, tagSize=16;
    static constexpr size_t fileSize=sizeof mark+nonceSize+keySize+tagSize;
    static bool sealer(mbedtls_gcm_context &gcm) {
        unsigned char secret[32]{};
        bool ok=R_SUCCEEDED(cfguInit());
        if (ok) {
            for (u32 i=0;i<4 && ok;++i) {
                u64 hash=0;
                ok=R_SUCCEEDED(CFGU_GenHashConsoleUnique(0x5846494bU+i,&hash)) && hash;
                memcpy(secret+8*i,&hash,8);
                wipe(&hash,sizeof hash);
            }
            cfguExit();
        }
        ok=ok && mbedtls_gcm_setkey(&gcm,MBEDTLS_CIPHER_ID_AES,secret,256)==0;
        wipe(secret,sizeof secret);
        return ok;
    }
    static bool hex(const char *key) {
        for (size_t i=0;i<keySize;++i)
            if (!((key[i]>='0' && key[i]<='9') || (key[i]>='a' && key[i]<='f'))) return false;
        return !key[keySize];
    }
public:
    static bool save(const char *path,const char *key) {
        unsigned char out[fileSize]{};
        unsigned char *nonce=out+sizeof mark, *sealed=nonce+nonceSize;
        if (!hex(key)) return false;
        memcpy(out,mark,sizeof mark);
        mbedtls_gcm_context gcm;
        mbedtls_gcm_init(&gcm);
        bool ok=R_SUCCEEDED(sslcGenerateRandomData(nonce,nonceSize)) && sealer(gcm) &&
            mbedtls_gcm_crypt_and_tag(&gcm,MBEDTLS_GCM_ENCRYPT,keySize,nonce,nonceSize,mark,sizeof mark,
                reinterpret_cast<const unsigned char *>(key),sealed,tagSize,sealed+keySize)==0;
        mbedtls_gcm_free(&gcm);
        char next[96], check[33]{};
        snprintf(next,sizeof next,"%s.new",path);
        FILE *f=ok ? fopen(next,"wb") : nullptr;
        if (f) {
            ok=fwrite(out,1,sizeof out,f)==sizeof out;
            ok=fclose(f)==0 && ok;
        } else ok=false;
        // Read it back before it replaces an older link. The card refuses a
        // rename over a file, so the older one goes first.
        ok=ok && load(next,check) && !memcmp(check,key,sizeof check);
        wipe(check,sizeof check);
        if (ok) { remove(path); ok=rename(next,path)==0; }
        if (!ok) remove(next);
        return ok;
    }
    static bool load(const char *path,char *key) {
        unsigned char in[fileSize+1]{};
        char opened[keySize+1]{};
        FILE *f=fopen(path,"rb");
        if (!f) return false;
        const size_t size=fread(in,1,sizeof in,f);
        fclose(f);
        if (size!=fileSize || memcmp(in,mark,sizeof mark)) return false;
        const unsigned char *nonce=in+sizeof mark, *sealed=nonce+nonceSize;
        mbedtls_gcm_context gcm;
        mbedtls_gcm_init(&gcm);
        const bool ok=sealer(gcm) &&
            mbedtls_gcm_auth_decrypt(&gcm,keySize,nonce,nonceSize,mark,sizeof mark,sealed+keySize,tagSize,
                sealed,reinterpret_cast<unsigned char *>(opened))==0 && hex(opened);
        mbedtls_gcm_free(&gcm);
        if (ok) memcpy(key,opened,sizeof opened);
        wipe(opened,sizeof opened);
        return ok;
    }
    static void drop(const char *path) {
        char next[96];
        snprintf(next,sizeof next,"%s.new",path);
        remove(next);
        remove(path);
    }
};
} // namespace xifo
