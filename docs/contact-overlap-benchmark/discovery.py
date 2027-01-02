#!/usr/bin/env python3
"""Synthetic Evenly discovery benchmark; no real phone numbers or PSI crypto.
Graph weights mirror trust.js shares/chance; simplified card receipt, fit and branch fairness.
"""
import numpy as np
from scipy import sparse
from scipy.sparse.csgraph import shortest_path
import csv, sys, time, json
from pathlib import Path
from collections import defaultdict
N=60000; REGION=3000; CIRCLE=150; K=30
SCENARIOS=[
 ('early_1pct',.01,0,1500,.8,'cluster'),
 ('base_5pct',.05,0,1500,.8,'cluster'),
 ('mature_20pct',.20,0,5000,.8,'cluster'),
 ('scarce_cards',.05,0,300,.25,'cluster'),
 ('weak_social_clusters',.05,0,1500,.8,'weak'),
 ('fake_random_50pct',.05,1,1500,.8,'random_fake'),
 ('fake_copied_50pct',.05,1,1500,.8,'copied_fake'),
]
# contacts are unique integer identities. Exclude own number; list sizes vary.
def population(seed, adoption, fake_ratio, typ):
 r=np.random.default_rng(seed)
 real=r.choice(N,int(N*adoption),replace=False); nr=len(real); nf=int(nr*fake_ratio); n=nr+nf
 user_idx=np.full(N,-1,dtype=np.int32);user_idx[real]=np.arange(nr)
 addr=[]; rr=real//REGION
 for i in real:
  a=i//CIRCLE*CIRCLE; z=i//REGION*REGION
  local=18 if typ=='weak' else 70
  ar=np.unique(np.r_[a+r.integers(CIRCLE,size=local),z+r.integers(REGION,size=55),r.integers(N,size=150-local),r.integers(30,size=2)])
  addr.append(ar[ar!=i])
 # fake address books: random synthetic identities or copied genuine list, worst-case
 for j in range(nf):
  if typ=='copied_fake': addr.append(addr[r.integers(nr)].copy())
  else: addr.append(np.unique(r.integers(N,size=175)))
 rows=np.repeat(np.arange(n),[len(a) for a in addr]);cols=np.concatenate(addr)
 matrix=sparse.csr_matrix((np.ones(len(rows),dtype=np.int16),(rows,cols)),shape=(n,N))
 genuine=matrix[:nr]; nonuser=matrix[:,user_idx<0]
 # invitation spanning tree: realistic known contact where possible, otherwise same region,
 # fallback global. Friendship edges only from actual address-book relationships.
 links=set(); parent=np.full(n,-1,dtype=np.int32); by_region=[[] for _ in range(N//REGION)]
 for a,i in enumerate(real):
  known=user_idx[addr[a]]; known=known[(known>=0)&(known!=a)]
  prev=known[known<a]
  if a:
   if len(prev): b=int(r.choice(prev))
   elif by_region[rr[a]]: b=int(r.choice(by_region[rr[a]]))
   else: b=int(r.integers(a))
   parent[a]=b;links.add((min(a,b),max(a,b)))
  by_region[rr[a]].append(a)
  for b in known:
   if b>a and r.random()<.48: links.add((a,int(b)))
 # fakes form their own network; 1% of genuine accounts act as bridge,
 # only one injected invitation tree; additional bridge edges simulate compromised real links.
 if nf:
  for a in range(nr,n):
   if a==nr: b=int(r.integers(nr))
   else: b=int(r.integers(nr,a))
   parent[a]=b;links.add((b,a))
   for b in r.integers(nr,n,size=3):
    if b!=a: links.add((min(a,int(b)),max(a,int(b))))
  for a in r.choice(nr,max(1,nr//100),replace=False):
   b=int(r.integers(nr,n));links.add((int(a),b))
 e=np.array(sorted(links),dtype=np.int32); row=np.r_[e[:,0],e[:,1]];col=np.r_[e[:,1],e[:,0]]
 G=sparse.csr_matrix((np.ones(len(row),dtype=np.int8),(row,col)),shape=(n,n))
 return r,nr,real,G,matrix,nonuser,parent
def route(G,ego):
 d=shortest_path(G,directed=False,indices=ego,unweighted=True)
 s=np.zeros(G.shape[0]);s[ego]=1
 coo=G.tocoo();a,b=coo.row,coo.col
 valid=np.isfinite(d[a]) & (d[b]==d[a]+1)
 a,b=a[valid],b[valid]; counts=np.bincount(a,minlength=len(d))
 for h in range(1,int(np.max(d[np.isfinite(d)]))+1):
  ix=d[b]==h; aa=a[ix];bb=b[ix]
  np.add.at(s,bb,s[aa]/(2*counts[aa]))
 return d,s
def chance(s):
 ordered=np.sort(s)[::-1]; tot=ordered.sum()
 if tot==0:return np.ones(len(s))
 typical=ordered[np.searchsorted(np.cumsum(ordered),tot/2)]
 return np.clip(8*s/typical,1e-6,1.)
def top(pool,order,weights,k=K):
 if len(pool)==0:return np.empty(0,dtype=int)
 return pool[np.argsort(order[pool]/weights[pool])[::-1][:k]]
def summary(sel, nr, ov, hidden, dist, full_dist, deg, probes, success, pool_n):
 genuine=sel[sel<nr]; size=len(sel)
 return [size, np.sum(hidden[genuine]>=3),np.sum(ov[genuine]>=3), np.sum(hidden[genuine]>0), np.sum(hidden[genuine]),np.sum((hidden[genuine]>=3)&(dist[genuine]>2)),np.sum((hidden[genuine]>=3)&(full_dist[genuine]>4)),np.sum(sel>=nr),np.sum(dist[sel]<=2),np.sum(deg[genuine]<=np.quantile(deg[:nr],.2)),probes,success,pool_n]
FIELDS=['shown','hidden3','all3','hidden1','hidden_sum','hidden3_beyond_local2','hidden3_beyond_global4','fakes','local2','lowdegree','attempts','completed','pool']
def run_seed(scenario, seed, egos=100):
 name,adopt,fake,cap,coverage,typ=scenario
 r,nr,real,G,M,H,parents=population(seed,adopt,fake,typ); n=G.shape[0]
 degree=G.getnnz(axis=1); out=defaultdict(list)
 ego_ids=r.choice(nr,min(egos,nr),replace=False)
 for i in ego_ids:
  full_d=shortest_path(G,directed=False,indices=i,unweighted=True)
  visible=np.flatnonzero(full_d<=2); far=np.flatnonzero(full_d>2)
  # Receipt favors nearby signed links, never consults contact overlap.
  far_receipt=min(len(far),max(0,cap-len(visible)),int(coverage*len(far)))
  if far_receipt:
   w=1/(1+full_d[far])**1.5;w=w/w.sum()
   visible=np.r_[visible,r.choice(far,far_receipt,False,p=w)]
  visible=np.unique(visible)
  local_idx=np.searchsorted(visible,i)
  LD,LS=route(G[visible][:,visible],local_idx)
  dist=np.full(n,np.inf);dist[visible]=LD
  part=np.zeros(n);part[visible]=LS
  # Candidate eligibility independently assigned: ~50%; assume all known direct friends excluded.
  eligible=r.random(n)<.5
  eligible[i]=False;eligible[G[i].indices]=False
  pool=visible[eligible[visible]]
  # Independent per-pair tie breaker reused across strategies.
  order=np.log(np.maximum(r.random(n),1e-15))
  weight=np.ones(n);weight[pool]=chance(part[pool])
  # branch protection proxy: actual invitation branch for visible records; missing links unknown,
  # applied uniformly to graph and PSI ranking, not random-only baseline.
  vmask=np.zeros(n,bool);vmask[visible]=True
  ancestors=set();a=i
  while a>=0 and vmask[a]: ancestors.add(a);a=parents[a]
  branch=np.full(n,-2,dtype=int)
  for a in visible:
   b=a; trail=[]
   while b>=0 and vmask[b] and branch[b]==-2 and parents[b]>=0 and vmask[parents[b]] and parents[b] not in ancestors:
    trail.append(b);b=parents[b]
   br=branch[b] if branch[b]!=-2 else b
   branch[b]=br
   for x in trail:branch[x]=br
  def rank(pool,weights,k=K,protect=True):
   if not protect:return top(pool,order,weights,k)
   ranked=top(pool,order,weights,len(pool));counts=defaultdict(int);first=[];later=[]
   for x in ranked:
    b=branch[x];counts[b]+=1
    (first if counts[b]<=10 else later).append(x)
   return np.array((first+later)[:k],dtype=int)
  # Overlap computed from private synthetic sets for evaluation; revealed ONLY for simulated completed PSI comparisons.
  ov=(M@M[i].T).toarray().ravel();hidden=(H@H[i].T).toarray().ravel()
  def record(mode,sel,probes=0,success=0):
   out[mode].append(summary(sel,nr,ov,hidden,dist,full_d,degree,probes,success,len(pool)))
  two=pool[dist[pool]==2]
  record('direct_links_2hop_only',rank(two,weight))
  a=rank(two,weight); rest=pool[~np.isin(pool,a)]
  record('direct_links_then_cards',np.r_[a,rank(rest,np.ones(n),K-len(a))])
  record('direct_links_then_route',np.r_[a,rank(rest,weight,K-len(a))])
  first=rank(two,weight,10); rest=pool[~np.isin(pool,first)]
  record('ten_direct_then_route',np.r_[first,rank(rest,weight,K-len(first))])
  record('received_cards_random',rank(pool,np.ones(n),protect=False))
  record('received_cards_distance',rank(pool,np.where(np.isfinite(dist),1/np.maximum(dist,1)**2,1e-6)))
  record('received_cards_route',rank(pool,weight))
  # A variable comparison budget. Availability includes consent and simultaneity in a single factor.
  # Each completed comparison exposes only an ideal bucket, not exact counts; unknowns are neutral.
  available=r.random(n)
  for budget, completion in [(15,.5),(60,.5),(120,.25),(120,.5),(120,1.)]:
   for proposal in ['route','random']:
    base=weight if proposal=='route' else np.ones(n)
    shortlist=rank(pool,base,budget,protect=(proposal=='route'))
    done=shortlist[available[shortlist]<completion]
    boost=np.ones(n);boost[done[ov[done]>=3]]=8.;boost[done[(ov[done]>0)&(ov[done]<3)]]=2.
    # Do not downrank unknown or zero-count people: boost only positive results.
    record(f'{proposal}_psi_{budget}_{int(completion*100)}',rank(pool,base*boost,protect=(proposal=='route')),len(shortlist),len(done))
  # Targeted budget: test people just outside the no-PSI deck (never query already selected).
  # Use an independently sampled availability flag shared across policies.
  deck=rank(pool,weight); outside=pool[~np.isin(pool,deck)]
  for budget in [15,30,60]:
   shortlist=rank(outside,weight,budget)
   done=shortlist[available[shortlist]<.5]
   b=np.ones(n);b[done[ov[done]>=3]]=8.;b[done[(ov[done]>0)&(ov[done]<3)]]=2.
   record(f'route_psi_outside_{budget}_50',rank(pool,weight*b),len(shortlist),len(done))
  if n>nr:
   shortlist=rank(pool,weight,120)
   done=shortlist[(available[shortlist]<.5)|(shortlist>=nr)]
   b=np.ones(n);b[done[ov[done]>=3]]=8.;b[done[(ov[done]>0)&(ov[done]<3)]]=2.
   record('route_psi_120_fake_always_online',rank(pool,weight*b),len(shortlist),len(done))
  # Oracle ONLY: impossible privacy-preserving all-pairs ground truth diagnostic.
  boost=np.where(ov>=3,8,np.where(ov>0,2,1))
  record('oracle_all_received_buckets',rank(pool,weight*boost),len(pool),len(pool))
 result=[]
 for mo,vals in out.items():
  sums=np.asarray(vals).sum(axis=0)
  row={'scenario':name,'seed':seed,'egos':len(vals),'mode':mo,'users':nr,'fake_users':n-nr}
  row.update(dict(zip(FIELDS,sums.tolist())))
  result.append(row)
 return result
def main():
 nseeds=int(sys.argv[1]) if len(sys.argv)>1 else 10
 egos=int(sys.argv[2]) if len(sys.argv)>2 else 100
 output=Path(__file__).parent
 allrows=[]; start=time.perf_counter()
 from concurrent.futures import ProcessPoolExecutor,as_completed
 jobs=[(sc,1001+i,egos) for sc in SCENARIOS for i in range(nseeds)]
 workers=int(sys.argv[3]) if len(sys.argv)>3 else 4
 with ProcessPoolExecutor(max_workers=workers) as ex:
  futures={ex.submit(run_seed,*job):job for job in jobs}
  for fu in as_completed(futures):
   sc,seed,_=futures[fu]
   allrows +=fu.result()
   print(sc[0],seed,round(time.perf_counter()-start,1),flush=True)
 allrows.sort(key=lambda r:(r['scenario'],r['seed'],r['mode']))
 with open(output/'raw_results.csv','w') as f:
  w=csv.DictWriter(f,fieldnames=allrows[0].keys());w.writeheader();w.writerows(allrows)
 groups=defaultdict(list)
 for row in allrows:groups[(row['scenario'],row['mode'])].append(row)
 results=[]
 for (sc,mode),rows in groups.items():
  t={k:sum(r[k] for r in rows) for k in ['egos']+FIELDS}; denominator=t['shown'] or 1
  d={'scenario':sc,'mode':mode,'seeds':len(rows),'egos':t['egos'],'shown_per_ego':t['shown']/t['egos'],'hidden3_pct':100*t['hidden3']/denominator,'hidden3_per_ego':t['hidden3']/t['egos'],'all3_pct':100*t['all3']/denominator,'hidden1_pct':100*t['hidden1']/denominator,'hidden_mean':t['hidden_sum']/denominator,'hidden3_beyond_local2_per_ego':t['hidden3_beyond_local2']/t['egos'],'hidden3_beyond_global4_per_ego':t['hidden3_beyond_global4']/t['egos'],'fake_pct':100*t['fakes']/denominator,'local2_pct':100*t['local2']/denominator,'lowdegree_pct':100*t['lowdegree']/denominator,'attempted_per_ego':t['attempts']/t['egos'],'completed_per_ego':t['completed']/t['egos'],'pool_per_ego':t['pool']/t['egos']}
  base={r['seed']:r for r in groups[(sc,'received_cards_route')]}
  dif=np.array([r['hidden3']/r['egos']-base[r['seed']]['hidden3']/base[r['seed']]['egos'] for r in rows])
  d['delta_vs_route_per_ego']=dif.mean(); d['delta_seed_se']=dif.std(ddof=1)/np.sqrt(len(dif)) if len(dif)>1 else 0
  results.append(d)
 with open(output/'summary.csv','w') as f:
  w=csv.DictWriter(f,fieldnames=results[0].keys());w.writeheader();w.writerows(results)
 print('Complete',len(allrows),'rows',round(time.perf_counter()-start,1),'seconds')
if __name__=='__main__':main()
