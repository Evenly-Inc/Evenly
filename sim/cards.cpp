// In which order should the cards come, when someone runs thousands of fakes whose own network is built just like that of real people?
//   g++ -O3 -march=native sim/cards.cpp -o /tmp/cards && /tmp/cards
// "fooled": how many real people let one of the fakes in, or became friends with one.
//   now                    by chance, a branch of the invitations gets at most a third
//   part, below an eighth  as in T.chance in core/trust.js: everyone passes on half of their part, divided over the people one step further
//   route                  the same without the halving, so distance itself does not count
// Fit, how busy someone is and warnings are left out. A model, not a measurement.
#include <bits/stdc++.h>
using namespace std; typedef vector<vector<int>> G; mt19937_64 R(7);
double U(){return uniform_real_distribution<double>(0,1)(R);} int I(int n){return (int)(U()*n);}
void link(G&g,int a,int b){if(a==b)return;for(int x:g[a])if(x==b)return;g[a].push_back(b);g[b].push_back(a);}
void grow(G&g,vector<int>&up,int s0,int N){vector<int>kids(N);for(int i=1;i<N;i++){int s=i-i%150,by;do by=i>s?s+I(i-s):I(i);while(kids[by]>=11);kids[by]++;up[s0+i]=s0+by;link(g,s0+i,s0+by);}
 for(int k=0;k<N*3;k++){int i=I(N),s=i-i%150,j=U()<.7?s+I(150):I(N);if(j<N&&g[s0+i].size()<40&&g[s0+j].size()<40)link(g,s0+i,s0+j);}}
int main(){const char*nm[]={"now","part, below usual","part, below an eighth","route, below usual","route, below a quarter","route, below an eighth","route, below a 32nd"};for(int N:{300,2000})for(int F:{0,5000})for(int g0:{10,100}){if(!F&&g0>10)continue;if(g0>N/5)continue;
 R.seed(11);int T=N+F;G g(T);vector<int>up(T,-1);grow(g,up,0,N);if(F)grow(g,up,N,F);
 if(F){set<int>vic;while((int)vic.size()<g0)vic.insert(I(N));int q=0;for(int x:vic){int f=q?N+I(F):N;link(g,x,f);if(!q)up[N]=x;q++;}}
 double fk[4][7]={},near2[4][7]={},hurt[4][7]={},hn[4]={},cnt[4]={};vector<double>ex[4][7];for(auto&a:ex)for(auto&b:a)b.assign(N,0);
 int V=F?200:N;for(int k=0;k<V;k++){int me=F?I(N):k;vector<int>d(T,99),o{me};d[me]=0;for(size_t a=0;a<o.size();a++)for(int y:g[o[a]])if(d[y]==99){d[y]=d[o[a]]+1;o.push_back(y);}
  vector<double>s(T);s[me]=1;for(int x:o){int n=0;for(int y:g[x])n+=d[y]==d[x]+1;for(int y:g[x])if(d[y]==d[x]+1)s[y]+=s[x]/2/n;}
  set<int>mine;for(int x=me;x>=0;x=up[x])mine.insert(x);auto branch=[&](int x){while(up[x]>=0&&!mine.count(up[x]))x=up[x];return x;};
  for(int z=0;z<4;z++){vector<int>p;for(int i=0;i<T;i++){int x=d[i];if(i!=me&&x<99&&(z==0?x==2:z==1?x>=2&&x<=4:z==2?x>=2:x>=5))p.push_back(i);}if(p.size()<31)continue;cnt[z]++;
   for(int m=0;m<7;m++){double cap=m==2||m==5?8:m==4?4:m==6?32:1;vector<double>w;for(int i:p)w.push_back(m==0?1:m<=2?s[i]:s[i]*pow(2,d[i]));auto t=w;sort(t.rbegin(),t.rend());double tot=accumulate(t.begin(),t.end(),0.),a=0,typ=1;for(double x:t){a+=x;if(a>=tot/2){typ=x;break;}}
    vector<pair<double,int>>v;for(size_t i=0;i<p.size();i++){double W=max(1e-6,min(1.,cap*w[i]/typ));if(p[i]<N){hurt[z][m]+=W<.1;if(m==0)hn[z]++;}v.push_back({log(U())/W,p[i]});}sort(v.rbegin(),v.rend());
    map<int,int>b;vector<int>first,later;for(auto&x:v)(++b[branch(x.second)]<=10?first:later).push_back(x.second);first.insert(first.end(),later.begin(),later.end());
    for(int i=0;i<30;i++){fk[z][m]+=first[i]>=N;near2[z][m]+=d[first[i]]==2;if(first[i]<N)ex[z][m][first[i]]++;}}}}
 printf("\n%d real, %d fakes, %d fooled\n",N,F,g0);const char*zn[]={"2 only","2 to 4","2 and further","5 and further"};
 vector<int>by(N);iota(by.begin(),by.end(),0);sort(by.begin(),by.end(),[&](int a,int b){return g[a].size()<g[b].size();});
 for(int z=0;z<4;z++){if(!cnt[z])continue;for(int m=0;m<7;m++){printf("  %-14s %-34s fakes %4.1f | friends of friends %4.1f | real people under a tenth %3.0f%%",zn[z],nm[m],fk[z][m]/cnt[z],near2[z][m]/cnt[z],100*hurt[z][m]/hn[z]);
  if(!F){double lo=0,hi=0,al=0;for(int i=0;i<N/5;i++)lo+=ex[z][m][by[i]],hi+=ex[z][m][by[N-1-i]];auto e=ex[z][m];for(double x:e)al+=x;sort(e.rbegin(),e.rend());double top=0;for(int i=0;i<N/10;i++)top+=e[i];printf(" | cards of the fifth with fewest friends %3.0f%%, most friends %3.0f%% (even: 20%%), the most shown tenth gets %3.0f%%",100*lo/al,100*hi/al,100*top/al);}puts("");}}}}
