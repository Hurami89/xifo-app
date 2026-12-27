#pragma once
#include <assert.h>
#include <string>
#include <type_traits>
enum {
    CURLOPT_URL, CURLOPT_PROXY, CURLOPT_CAINFO, CURLOPT_SSL_VERIFYHOST, CURLOPT_SSL_VERIFYPEER,
    CURLOPT_SSLVERSION, CURLOPT_FOLLOWLOCATION, CURLOPT_HTTPHEADER, CURLOPT_NOSIGNAL,
    CURLOPT_CONNECTTIMEOUT, CURLOPT_TIMEOUT, CURLOPT_ACCEPT_ENCODING, CURLOPT_WRITEFUNCTION,
    CURLOPT_WRITEDATA, CURLOPT_POSTFIELDS, CURLINFO_RESPONSE_CODE, CURL_GLOBAL_DEFAULT,
    CURL_SSLVERSION_TLSv1_2
};
enum { CURLE_OK, CURLE_PEER_FAILED_VERIFICATION, CURLE_SSL_CACERT_BADFILE, CURLE_SSL_CONNECT_ERROR };
struct curl_slist { char *data; curl_slist *next; };
inline curl_slist *curl_slist_append(curl_slist *head,const char *s) {
    auto *data=new char[strlen(s)+1];
    memcpy(data,s,strlen(s)+1);
    auto *node=new curl_slist{data,nullptr};
    if (!head) return node;
    head->next=node;
    return head;
}
inline void curl_slist_free_all(curl_slist *node) {
    while (node) { auto *old=node; node=node->next; delete[] old->data; delete old; }
}
using Callback=size_t (*)(char*,size_t,size_t,void*);
struct CURL {
    std::string url,body,ca,auth;
    long peer=0,host=0,follow=-1,minimum=0;
    Callback write=nullptr;
    void *ctx=nullptr;
};
namespace fake {
inline int result=CURLE_OK;
inline long status=200;
inline int posts=0, gets=0, stableGets=0;
inline std::string stable;
inline std::string claim=R"({"ok":true})";
inline std::string me=R"({"cards":[{"name":"Sample","mlvl":72,"mjob":1}]})";
}
inline int curl_global_init(int) {return 0;}
inline void curl_global_cleanup() {}
inline CURL *curl_easy_init() {return new CURL;}
inline void curl_easy_cleanup(CURL *c) {delete c;}
template<class T> int curl_easy_setopt(CURL *c,int option,T value) {
    if constexpr (std::is_same_v<T,Callback>) c->write=value;
    else if constexpr (std::is_same_v<T,curl_slist*>) c->auth=value->data;
    else if constexpr (std::is_same_v<T,long>) {
        if (option==CURLOPT_SSL_VERIFYPEER) c->peer=value;
        if (option==CURLOPT_SSL_VERIFYHOST) c->host=value;
        if (option==CURLOPT_FOLLOWLOCATION) c->follow=value;
        if (option==CURLOPT_SSLVERSION) c->minimum=value;
    } else if constexpr (std::is_convertible_v<T,const char *>) {
        if (option==CURLOPT_URL) c->url=value;
        if (option==CURLOPT_POSTFIELDS) c->body=value;
        if (option==CURLOPT_CAINFO) c->ca=value;
    } else c->ctx=value;
    return CURLE_OK;
}
inline void curl_easy_getinfo(CURL*,int,long *status) { *status=fake::status; }
inline int curl_easy_perform(CURL *c) {
    assert(c->peer==1 && c->host==2 && c->follow==0 && c->ca=="romfs:/ca.pem");
    assert(c->minimum==CURL_SSLVERSION_TLSv1_2);
    assert(c->auth=="X-Armory-Phone: abababababababababababababababab");
    const bool post=!c->body.empty();
    const bool stable=c->url=="https://xiforever.com/armory/api/stable?char=Sample";
    if (post) {
        assert(c->url=="https://xiforever.com/armory/api/claim");
        assert(c->body==R"({"code":"AB2345"})");
        ++fake::posts;
    } else if (stable) {
        ++fake::stableGets;
    } else {
        assert(c->url=="https://xiforever.com/armory/api/me");
        ++fake::gets;
    }
    if (fake::result!=CURLE_OK) return fake::result;
    auto &s=post ? fake::claim : stable ? fake::stable : fake::me;
    const size_t first=s.size()/2;
    if (c->write(s.data(),1,first,c->ctx)!=first) return 23;
    return c->write(s.data()+first,1,s.size()-first,c->ctx)==s.size()-first ? CURLE_OK : 23;
}
