#pragma once
#include <3ds.h>
#include <curl/curl.h>
#include <malloc.h>
#include <stdio.h>
#include "armory.hpp"
#include "link.hpp"

namespace xifo {
enum class State { Waiting, Loaded, Rejected, Forgotten, Tls, Offline, Unexpected, TooLarge, Unavailable };
inline const char *message(State status) {
    switch (status) {
        case State::Waiting: return "PAIR FROM LAUNCHER > CHARACTERS";
        case State::Loaded: return "ARMORY SNAPSHOT  /  LINKED";
        case State::Rejected: return "INVALID OR EXPIRED CODE";
        case State::Forgotten: return "DEVICE UNLINKED  /  PAIR AGAIN";
        case State::Tls: return "TLS FAILED  /  CHECK SYSTEM DATE";
        case State::Offline: return "OFFLINE  /  CHECK WI-FI AND RETRY";
        case State::TooLarge: return "ARMORY REPLY EXCEEDS 6 MIB";
        case State::Unavailable: return "STABLE NOT AVAILABLE ON THIS HUB";
        default: return "ARMORY REPLY NOT RECOGNIZED";
    }
}

class Network {
    static constexpr size_t limit=6*1024*1024;
    struct Reply {
        char *data;
        size_t bytes=0;
        bool overflow=false;
    };
    struct Task {
        char key[33]{}, code[7]{}, target[21]{};
        Roster next{};
        Stable stable{};
        State result=State::Offline;
    } task;
    Thread worker=nullptr;
    char key[33]{};
    const char *file=nullptr;
    u32 *socMemory=nullptr;
    bool ready=false;

    static size_t write(char *buf, size_t size, size_t n, void *ptr) {
        auto &out=*static_cast<Reply *>(ptr);
        if (size && n>(limit-out.bytes)/size) { out.overflow=true; return 0; }
        memcpy(out.data+out.bytes,buf,n*size);
        out.bytes+=n*size;
        return n*size;
    }
    static bool newKey(char *out) {
        unsigned char random[16]{};
        if (R_FAILED(sslcGenerateRandomData(random,sizeof random))) return false;
        for (int i=0;i<16;++i) snprintf(out+2*i,3,"%02x",unsigned(random[i]));
        wipe(random,sizeof random);
        return true;
    }
    static State request(Task &t, bool claim) {
        CURL *curl=curl_easy_init();
        if (!curl) return State::Offline;
        Reply reply{static_cast<char *>(malloc(limit))};
        char header[64], body[32];
        snprintf(header,sizeof header,"X-Armory-Phone: %s",t.key);
        snprintf(body,sizeof body,"{\"code\":\"%s\"}",t.code);
        curl_slist *auth=curl_slist_append(nullptr,header);
        curl_slist *headers=auth ? curl_slist_append(auth,"Content-Type: application/json") : nullptr;
        State result=State::Offline;
        const char *url=claim ? "https://xiforever.com/armory/api/claim" : "https://xiforever.com/armory/api/me";
        char query[96];
        if (*t.target) {
            // Only alphabetic character names from the linked roster can reach this GET.
            snprintf(query,sizeof query,"https://xiforever.com/armory/api/stable?char=%s",t.target);
            url=query;
        }
        // Explicit CA bundle in the binary. Never follow redirects, trust SD
        // certificates, use a proxy or fall back to an unverified connection.
        if (reply.data && headers &&
            curl_easy_setopt(curl,CURLOPT_URL,url)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_CAINFO,"romfs:/ca.pem")==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_PROXY,"")==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_SSL_VERIFYHOST,2L)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_SSL_VERIFYPEER,1L)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_SSLVERSION,long(CURL_SSLVERSION_TLSv1_2))==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_FOLLOWLOCATION,0L)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_HTTPHEADER,headers)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_NOSIGNAL,1L)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_CONNECTTIMEOUT,10L)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_TIMEOUT,30L)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_ACCEPT_ENCODING,"gzip")==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_WRITEFUNCTION,&Network::write)==CURLE_OK &&
            curl_easy_setopt(curl,CURLOPT_WRITEDATA,&reply)==CURLE_OK &&
            (!claim || curl_easy_setopt(curl,CURLOPT_POSTFIELDS,body)==CURLE_OK)) {
            const auto rc=curl_easy_perform(curl);
            long status=0;
            curl_easy_getinfo(curl,CURLINFO_RESPONSE_CODE,&status);
            if (rc==CURLE_PEER_FAILED_VERIFICATION || rc==CURLE_SSL_CACERT_BADFILE || rc==CURLE_SSL_CONNECT_ERROR)
                result=State::Tls;
            // Only the Armory's own answer unlinks: a proxy or a blocked network
            // may say 403 too, and the saved link must outlive those.
            else if (status==403) result=reply.bytes && *reply.data=='{' ? State::Forgotten : State::Offline;
            else if (reply.overflow) result=State::TooLarge;
            else if (*t.target && (status==503 || status==404)) result=State::Unavailable;
            else if (rc==CURLE_OK && status==200) {
                Reader reader(reply.data,reply.bytes);
                if (claim) result=reader.claimed() ? State::Loaded : State::Rejected;
                else if (*t.target) result=reader.readStable(t.stable,t.target) ? State::Loaded : State::Unexpected;
                else result=reader.read(t.next) ? State::Loaded : State::Unexpected;
            }
        }
        curl_easy_cleanup(curl);
        if (auth) wipe(auth->data,strlen(auth->data));
        curl_slist_free_all(auth);
        wipe(header,sizeof header); wipe(body,sizeof body);
        if (reply.data) { wipe(reply.data,reply.bytes); free(reply.data); }
        return result;
    }
    static void run(void *ctx) {
        Task &t=*static_cast<Task *>(ctx);
        if (*t.code) {
            if (!newKey(t.key)) return;
            t.result=request(t,true);
            if (t.result!=State::Loaded) { wipe(t.key,sizeof t.key); return; }
        }
        t.result=request(t,false);
    }
public:
    Roster roster{};
    State status=State::Waiting;
    Stable stable{};
    State stableStatus=State::Waiting;
    bool busy() const { return worker!=nullptr; }
    bool paired() const { return *key!=0; }
    bool kept=false;    // the link in memory is also on the card
    // The link from an earlier start. True when there is one to refresh with.
    bool recall(const char *path) {
        char next[96];
        file=path;
        snprintf(next,sizeof next,"%s.new",path);
        kept=SavedLink::load(path,key) || SavedLink::load(next,key);
        return kept;
    }
    void close() {
        if (busy()) return;
        wipe(key,sizeof key);
        wipe(&roster,sizeof roster);
        wipe(&stable,sizeof stable);
        stableStatus=State::Waiting;
        status=State::Waiting;
        kept=false;
    }
    void forget() {
        if (busy()) return;
        close();
        if (file) SavedLink::drop(file);
    }
    void startStable(int index) {
        if (!busy() && paired() && index>=0 && index<roster.count && Stable::eligible(roster.cards[index]))
            begin(nullptr,roster.cards[index].name);
    }
    void start(char *input) { begin(input,nullptr); }
private:
    void begin(char *input,const char *target) {
        if (busy()) return;
        if (!paired() && (!input || !normalizeCode(input))) { status=State::Rejected; return; }
        State &channel=target ? stableStatus : status;
        wipe(&stable,sizeof stable);
        stableStatus=State::Waiting;
        if (!ready) {
            channel=State::Offline;
            socMemory=static_cast<u32*>(memalign(0x1000,1024*1024));
            if (!socMemory || R_FAILED(socInit(socMemory,1024*1024))) { free(socMemory); socMemory=nullptr; return; }
            // devkitPro's 3ds-mbedtls calls sslcGenerateRandomData for TLS.
            if (R_FAILED(sslcInit(0))) { socExit(); free(socMemory); socMemory=nullptr; return; }
            if (curl_global_init(CURL_GLOBAL_DEFAULT)!=CURLE_OK) {
                sslcExit(); socExit(); free(socMemory); socMemory=nullptr; return;
            }
            ready=true;
        }
        task.result=State::Offline;
        if (target) snprintf(task.target,sizeof task.target,"%s",target);
        if (paired()) memcpy(task.key,key,sizeof key);
        else memcpy(task.code,input,sizeof task.code);
        worker=threadCreate(run,&task,128*1024,0x31,-2,false);
        if (!worker) { wipe(&task,sizeof task); channel=State::Offline; }
    }
public:
    bool poll(bool wait=false) {
        // A zero-timeout poll may return a positive timeout Result. Only zero
        // gives the UI ownership of the worker's response and credentials.
        if (!busy() || threadJoin(worker,wait ? UINT64_MAX : 0)!=0) return false;
        threadFree(worker); worker=nullptr;
        if (task.result==State::Forgotten) { forget(); status=State::Forgotten; }
        else if (*task.target) {
            stableStatus=task.result;
            if (stableStatus==State::Loaded) stable=task.stable;
        } else {
            status=task.result;
            const bool fresh=!paired() && *task.key;
            memcpy(key,task.key,sizeof key);
            if (fresh) kept=file && SavedLink::save(file,key);
            if (task.result==State::Loaded) roster=task.next;
        }
        wipe(&task,sizeof task);
        return true;
    }
    void shutdown() {
        poll(true);
        close();
        if (ready) { curl_global_cleanup(); sslcExit(); socExit(); free(socMemory); }
    }
};
} // namespace xifo
