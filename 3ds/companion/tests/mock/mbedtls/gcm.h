#pragma once
// Host-only stand-in with the real call shapes. It mixes the key into the text
// and a small checksum, enough to notice another console or a changed byte.
#include <stddef.h>
#include <string.h>
enum { MBEDTLS_CIPHER_ID_AES=2, MBEDTLS_GCM_ENCRYPT=1 };
struct mbedtls_gcm_context { unsigned char key[32]; bool ready; };
inline void mbedtls_gcm_init(mbedtls_gcm_context *c) { memset(c,0,sizeof *c); }
inline void mbedtls_gcm_free(mbedtls_gcm_context *c) { memset(c,0,sizeof *c); }
inline int mbedtls_gcm_setkey(mbedtls_gcm_context *c,int,const unsigned char *key,unsigned bits) {
    if (bits!=256) return -1;
    memcpy(c->key,key,32); c->ready=true;
    return 0;
}
inline void mockTag(const mbedtls_gcm_context *c,const unsigned char *iv,const unsigned char *text,size_t n,unsigned char *tag) {
    unsigned h=2166136261u;
    for (int i=0;i<16;++i) {
        for (unsigned char b:c->key) h=(h^b)*16777619u;
        for (int j=0;j<12;++j) h=(h^iv[j])*16777619u;
        for (size_t j=0;j<n;++j) h=(h^text[j])*16777619u;
        tag[i]=static_cast<unsigned char>(h>>24);
    }
}
inline int mbedtls_gcm_crypt_and_tag(mbedtls_gcm_context *c,int mode,size_t n,const unsigned char *iv,size_t ivn,
        const unsigned char *,size_t,const unsigned char *in,unsigned char *out,size_t tagn,unsigned char *tag) {
    if (!c->ready || mode!=MBEDTLS_GCM_ENCRYPT || ivn!=12 || tagn!=16) return -1;
    for (size_t i=0;i<n;++i) out[i]=static_cast<unsigned char>(in[i]^c->key[i%32]^0x5a);
    mockTag(c,iv,in,n,tag);
    return 0;
}
inline int mbedtls_gcm_auth_decrypt(mbedtls_gcm_context *c,size_t n,const unsigned char *iv,size_t ivn,
        const unsigned char *,size_t,const unsigned char *tag,size_t tagn,const unsigned char *in,unsigned char *out) {
    unsigned char made[16];
    if (!c->ready || ivn!=12 || tagn!=16) return -1;
    for (size_t i=0;i<n;++i) out[i]=static_cast<unsigned char>(in[i]^c->key[i%32]^0x5a);
    mockTag(c,iv,out,n,made);
    if (!memcmp(made,tag,16)) return 0;
    memset(out,0,n);
    return -1;
}
