// A model of the whole network, to choose limits. Not the app itself: people, friendships and who keeps whose card.
// gcc -O3 -march=native -fopenmp scale.c -o scale -lm && ./scale reach 1000000 ; ./scale gossip 60000 1000
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include <omp.h>
typedef uint32_t u32; typedef uint64_t u64;
static u64 mix(u64 x){x+=0x9e3779b97f4a7c15ull;x=(x^(x>>30))*0xbf58476d1ce4e5b9ull;x=(x^(x>>27))*0x94d049bb133111ebull;return x^(x>>31);}
static inline u32 rnd(u64*s,u32 n){*s+=0x9e3779b97f4a7c15ull;return (u32)(((mix(*s)>>32)*n)>>32);}
static inline double uni(u64*s){*s+=0x9e3779b97f4a7c15ull;return (mix(*s)>>11)*0x1p-53;}
static u32 M,AREA,*off,*adj; enum{COM=150};
// Friend groups of 150, inside areas, inside a country. 60% of friendships in the group, 30% in the area, 10% anywhere. Everyone also has the person who invited them.
static void build(double mean){
  u32 cap=(u32)(M*(mean/2+2)); u32(*e)[2]=malloc(8ull*cap); u64 s=7; u32 n=0;
  for(u32 i=1;i<M;i++){u32 g=i/COM*COM,a=i/AREA*AREA; u32 j= i>g? g+rnd(&s,i-g) : i>a? a+rnd(&s,i-a) : rnd(&s,i); e[n][0]=i;e[n++][1]=j;}
  while(n<M*mean/2){u32 i=rnd(&s,M); /* some people have many more friends */ if(uni(&s)>pow(uni(&s),0.8)) i=i/7*7; if(i>=M)continue; double p=uni(&s); u32 g=i/COM*COM,a=i/AREA*AREA,j= p<.6? g+rnd(&s,COM) : p<.9? a+rnd(&s,AREA) : rnd(&s,M); if(j>=M||j==i)continue; e[n][0]=i;e[n++][1]=j;}
  off=calloc(M+2,4); for(u32 k=0;k<n;k++){off[e[k][0]+1]++;off[e[k][1]+1]++;} for(u32 i=0;i<M;i++)off[i+1]+=off[i]; adj=malloc(8ull*n); u32*p=malloc(4ull*M); memcpy(p,off,4ull*M);
  for(u32 k=0;k<n;k++){adj[p[e[k][0]]++]=e[k][1];adj[p[e[k][1]]++]=e[k][0];} free(e);free(p);
}
static u32 bfs(u32 me,u32*q,uint8_t*d,u32 lim){memset(d,255,M);d[me]=0;u32 h=0,t=0;q[t++]=me;while(h<t){u32 i=q[h++];if(d[i]>=lim)break;for(u32 k=off[i];k<off[i+1];k++){u32 j=adj[k];if(d[j]==255){d[j]=d[i]+1;q[t++]=j;}}}return t;}
int main(int c,char**v){
  M=atoi(v[2]);AREA=M<100000?M/3+1:50000;double mean=c>4?atof(v[4]):8; build(mean);
  if(!strcmp(v[1],"reach")){u32*q=malloc(4ull*M);uint8_t*d=malloc(M);u64 s=3;double sum[12]={0},near[12]={0};int S=60;for(int x=0;x<S;x++){u32 me=rnd(&s,M);u32 t=bfs(me,q,d,11);for(u32 i=0;i<t;i++){int k=d[q[i]];sum[k]++;if(q[i]/AREA==me/AREA)near[k]++;}}
    printf("%u people, %.0f friends each\nsteps  people within   of whom in my area\n",M,mean);double a=0,b=0;for(int k=0;k<9;k++){a+=sum[k]/S;b+=near[k]/S;if(k)printf("%4d %14.0f %14.0f\n",k,a,b);}return 0;}
  u32 N=atoi(v[3]);int rounds=c>5?atoi(v[5]):10;double online=.25;int spare=1,only=c>6?atoi(v[6]):-1;
  for(int mode=0;mode<3;mode++){if(only>=0&&mode!=only)continue; // 0: phones in my area at random. 1: also direct friends. 2: also friends of friends
    u32*A=malloc(4ull*M*N),*B=malloc(4ull*M*N),*na=malloc(4*M),*nb=malloc(4*M);for(u32 i=0;i<M;i++){A[(u64)i*N]=i;na[i]=1;}
    printf("%s\n",mode==0?"only random phones in the area":mode==1?"+ direct friends":"+ friends of friends");
    for(int r=1;r<=rounds;r++){
      #pragma omp parallel
      {u32*st=calloc(M,4),*qq=malloc(4ull*N*40+4*M),stamp=0;uint8_t*dd=malloc(M);
      #pragma omp for schedule(dynamic,256)
      for(u32 me=0;me<M;me++){u64 s=mix(me*1000003ull+r*77+mode);u32*own=A+(u64)me*N,*out=B+(u64)me*N;
        #define ON(j) ((mix(((u64)(j)<<20)^r)&1023)<online*1024)
        if(!ON(me)){memcpy(out,own,4*na[me]);nb[me]=na[me];continue;}
        stamp+=2;u32 K=stamp,V=stamp+1;for(u32 i=0;i<na[me];i++)st[own[i]]=K;
        u32 peers[32];int np=0;
        #define TAKE(p) {peers[np++]=p;u32*o=A+(u64)(p)*N;for(u32 i=0;i<na[p];i++)st[o[i]]=K;}
        for(int k=0;k<8;k++){for(int t=0;t<40;t++){u32 j=me/AREA*AREA+rnd(&s,AREA);if(j<M&&j!=me&&ON(j)){TAKE(j);break;}}}
        u32 deg=off[me+1]-off[me];
        if(mode)for(u32 k=0,got=0;k<deg&&got<8;k++){u32 j=adj[off[me]+k];if(ON(j)){TAKE(j);got++;}}
        if(mode==2&&deg)for(int t=0,got=0;t<40&&got<6;t++){u32 f=adj[off[me]+rnd(&s,deg)];u32 j=adj[off[f]+rnd(&s,off[f+1]-off[f])];if(j!=me&&ON(j)){TAKE(j);got++;}}
        // own friends' cards always come along when they are online or were seen: walk outwards over cards I now hold, nearest first
        st[me]=V;u32 h=0,t=0;qq[t++]=me;while(h<t&&t<N*20){u32 i=qq[h++];if(h>N)break;for(u32 k=off[i];k<off[i+1];k++){u32 j=adj[k];if(st[j]==K){st[j]=V;qq[t++]=j;}}}
        u32 n=t<N?t:N;memcpy(out,qq,4*n);
        // room left: keep cards of people I cannot place yet, others may need them
        #define SPARE(p) {u32*o=A+(u64)(p)*N;for(u32 i=0;i<na[p]&&n<N;i++)if(st[o[i]]==K){st[o[i]]=V;out[n++]=o[i];}}
        if(spare&&n<N){SPARE(me);for(int x=0;x<np&&n<N;x++)SPARE(peers[x]);}
        nb[me]=n;}
      free(st);free(qq);free(dd);}
      u32*x=A;A=B;B=x;x=na;na=nb;nb=x;
      if(r==1||r%12==0||r==rounds){u32*q=malloc(4ull*M);uint8_t*d=malloc(M);u32*w=calloc(M,4);u64 s=5;double have=0,want=0,fill=0,hc=0,wc=0;int S=300;for(int k=0;k<S;k++){u32 me=rnd(&s,M);u32 t=bfs(me,q,d,20);u32 lim=t<N?t:N;int edge=d[q[lim-1]];for(u32 i=0;i<na[me];i++)w[A[(u64)me*N+i]]=k+1;for(u32 i=0;i<lim;i++){want++;have+=w[q[i]]==k+1;if(d[q[i]]<edge){wc++;hc+=w[q[i]]==k+1;}}fill+=na[me];}
        printf("  after %2d rounds: holds %5.0f people; %5.1f%% of everyone closer than the outer ring\n",r,fill/S,100*hc/wc);fflush(stdout);free(q);free(d);free(w);}
    }
    free(A);free(B);free(na);free(nb);
  }
}
