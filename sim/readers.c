// If a profile could be read within some handshakes: how many people are that, how sure is it, and how long until they can?
// gcc -O3 -march=native -fopenmp sim/readers.c -o readers -lm && ./readers 200000 8
// A model, not the app. Friendships as in scale.c. Phones open the app 8 times a day for 5 minutes between 8:00 and 23:00, and a part stays connected all day (as in the numbers in #157).
// The key of a profile goes from friend to friend. Either only when both phones are on in the same minute, or also as a sealed letter that the sender's own friends carry (the rule of #157).
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
typedef uint32_t u32; typedef uint64_t u64;
enum{COM=150,DAY=1440,DAYS=14,T=DAY*DAYS,W=T/64+1,H=6};
static u64 mix(u64 x){x+=0x9e3779b97f4a7c15ull;x=(x^(x>>30))*0xbf58476d1ce4e5b9ull;x=(x^(x>>27))*0x94d049bb133111ebull;return x^(x>>31);}
static inline u32 rnd(u64*s,u32 n){*s+=0x9e3779b97f4a7c15ull;return (u32)(((mix(*s)>>32)*n)>>32);}
static inline double uni(u64*s){*s+=0x9e3779b97f4a7c15ull;return (mix(*s)>>11)*0x1p-53;}
static u32 M,AREA,*off,*adj;
static void build(double mean){ // the same as in scale.c
  u32 cap=(u32)(M*(mean/2+2)); u32(*e)[2]=malloc(8ull*cap); u64 s=7; u32 n=0;
  for(u32 i=1;i<M;i++){u32 g=i/COM*COM,a=i/AREA*AREA; u32 j= i>g? g+rnd(&s,i-g) : i>a? a+rnd(&s,i-a) : rnd(&s,i); e[n][0]=i;e[n++][1]=j;}
  while(n<M*mean/2){u32 i=rnd(&s,M); if(uni(&s)>pow(uni(&s),0.8)) i=i/7*7; if(i>=M)continue; double p=uni(&s); u32 g=i/COM*COM,a=i/AREA*AREA,j= p<.6? g+rnd(&s,COM) : p<.9? a+rnd(&s,AREA) : rnd(&s,M); if(j>=M||j==i)continue; e[n][0]=i;e[n++][1]=j;}
  off=calloc(M+2,4); for(u32 k=0;k<n;k++){off[e[k][0]+1]++;off[e[k][1]+1]++;} for(u32 i=0;i<M;i++)off[i+1]+=off[i]; adj=malloc(8ull*n); u32*p=malloc(4ull*M); memcpy(p,off,4ull*M);
  for(u32 k=0;k<n;k++){adj[p[e[k][0]]++]=e[k][1];adj[p[e[k][1]]++]=e[k][0];} free(e);free(p);
}
static u32 bfs(u32 me,u32 not,u32*q,uint8_t*d,u32 lim){memset(d,255,M);d[me]=0;u32 h=0,t=0;q[t++]=me;while(h<t){u32 i=q[h++];if(d[i]>=lim)break;for(u32 k=off[i];k<off[i+1];k++){u32 j=adj[k];if((i==me&&j==not)||(i==not&&j==me))continue;if(d[j]==255){d[j]=d[i]+1;q[t++]=j;}}}return t;}
static u64*on; static double always;
static void times(u32 i){u64*o=on+(u64)i*W,s=mix(i*77ull+5);if(uni(&s)<always){memset(o,255,8*W);return;}memset(o,0,8*W);for(int d=0;d<DAYS;d++)for(int k=0;k<8;k++){u32 t=d*DAY+480+rnd(&s,895);for(int x=0;x<5;x++)o[(t+x)>>6]|=1ull<<((t+x)&63);}}
static u32 both(u32 a,u32 b,u32 t){const u64*x=on+(u64)a*W,*y=on+(u64)b*W;u32 w=t>>6;if(w>=W)return T;u64 v=x[w]&y[w]&(~0ull<<(t&63));while(!v){if(++w>=W)return T;v=x[w]&y[w];}u32 r=(w<<6)+__builtin_ctzll(v);return r<T?r:T;}
int main(int c,char**v){
  M=c>1?atoi(v[1]):200000;double mean=c>2?atof(v[2]):8;AREA=M<100000?M/3+1:50000;build(mean);const int S=400;
  double in[H+1]={0},one[H+1]={0},back[H+1]={0};
  #pragma omp parallel
  {u32*q=malloc(4ull*M);uint8_t*d=malloc(M);
  #pragma omp for reduction(+:in[:H+1],one[:H+1],back[:H+1])
  for(int x=0;x<S;x++){u64 s=mix(x+11);u32 me=rnd(&s,M);u32 t=bfs(me,M,q,d,H);u32 n[H+1]={0};for(u32 i=1;i<t;i++)n[d[q[i]]]++;u32 a=0;for(int h=1;h<=H;h++){a+=n[h];in[h]+=a;one[h]+=1-pow(.999,a);}
    u32 f=adj[off[me]+rnd(&s,off[me+1]-off[me])];bfs(me,f,q,d,H);for(int h=2;h<=H;h++)back[h]+=d[f]<=h;}
  free(q);free(d);}
  printf("%u people, %.0f friends each\nhandshakes | people who can read | at least one copies everything, if 1 in 1000 does | an ex-friend still within reach through others\n",M,mean);
  for(int h=1;h<=H;h++)printf("%10d | %19.0f | %47.0f%% | %44.0f%%\n",h,in[h]/S,100*one[h]/S,h>1?100*back[h]/S:0.);
  on=malloc(8ull*W*M);double al[]={0,.1,.3};
  for(int a=0;a<3;a++)for(int carry=0;carry<2;carry++){always=al[a];
    #pragma omp parallel for
    for(u32 i=0;i<M;i++)times(i);
    double got[5][3]={{0}},all[5]={0};const int days[3]={1,3,7},R=120;
    #pragma omp parallel
    {u32*q=malloc(4ull*M),*at=malloc(4ull*M);uint8_t*d=malloc(M);
    #pragma omp for reduction(+:got[:5][:3],all[:5]) schedule(dynamic,1)
    for(int x=0;x<R;x++){u64 s=mix(x+900);u32 me=rnd(&s,M);u32 n=bfs(me,M,q,d,4);u32 t0=DAY+480+rnd(&s,890);memset(at,255,4ull*M);at[me]=t0; // starts at a random moment of the second day
      // earliest arrival over friendships, inside four handshakes; later rounds only make it earlier
      for(int ch=1,k=0;ch&&k<12;k++){ch=0;for(u32 i=0;i<n;i++){u32 u=q[i];if(at[u]>=T||d[u]>=4)continue;u32 fr[64],tf[64];int nf=0;if(carry)for(u32 e=off[u];e<off[u+1]&&nf<64;e++){fr[nf]=adj[e];tf[nf]=both(u,adj[e],at[u]);nf++;}
        for(u32 e=off[u];e<off[u+1];e++){u32 w=adj[e];if(d[w]>4||at[w]<=at[u])continue;u32 z=both(u,w,at[u]);for(int y=0;y<nf;y++)if(fr[y]!=w&&tf[y]<z){u32 g=both(fr[y],w,tf[y]);if(g<z)z=g;}if(z<at[w]){at[w]=z;ch=1;}}}}
      for(u32 i=1;i<n;i++){u32 u=q[i];all[d[u]]++;for(int y=0;y<3;y++)got[d[u]][y]+=at[u]!=~0u&&at[u]<T&&at[u]-t0<=(u32)days[y]*DAY;}}
    free(q);free(at);free(d);}
    printf("\n%.0f%% of phones stay connected, %s. Share that can read a new person's profile after\nhandshakes |  1 day | 3 days | 7 days\n",100*always,carry?"and friends carry the key as a letter":"and the key only goes directly");
    for(int h=1;h<=4;h++)printf("%10d | %5.0f%% | %5.0f%% | %5.0f%%\n",h,100*got[h][0]/all[h],100*got[h][1]/all[h],100*got[h][2]/all[h]);}
}
