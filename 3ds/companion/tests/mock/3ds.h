#pragma once
// Host-only service substitutes. The ARM build never adds tests/mock to its includes.
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <assert.h>
#include <malloc.h>
using u32=uint32_t;
using u64=uint64_t;
#define R_FAILED(value) ((value)<0)
#define R_SUCCEEDED(value) ((value)>=0)
#define memalign(alignment,bytes) malloc(bytes)
inline int socInit(u32*,u32) {return 0;}
inline void socExit() {}
namespace fake { inline u64 console=0x1122334455667788ULL; }
inline int cfguInit() {return 0;}
inline void cfguExit() {}
inline int CFGU_GenHashConsoleUnique(u32 salt,u64 *hash) {
    *hash=fake::console ? fake::console*salt : 0; return 0;
}
inline int sslcInit(int) {return 0;}
inline void sslcExit() {}
inline int sslcGenerateRandomData(unsigned char *out,size_t size) {
    memset(out,0xab,size); return 0;
}
struct Job { void (*fn)(void*); void *context; };
using Thread=Job*;
inline Thread threadCreate(void (*fn)(void*),void *context,int,int,int,bool) {
    return new Job{fn,context};
}
inline int threadJoin(Thread job,uint64_t timeout) {
    if (!timeout) return 0x09401bfe;
    job->fn(job->context);
    return 0;
}
inline void threadFree(Thread job) { delete job; }
