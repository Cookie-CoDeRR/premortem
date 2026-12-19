import csv, datetime, statistics, collections, os, json, sys
RAW='build/raw'; IN='build/nifty_options.csv'; OUT='app/data.json'
rows=[]
with open(IN) as f:
    for line in f:
        p=line.rstrip('\n').split(',')
        d,ex,k,t,st,cl,und,lot=p
        try: k=float(k)
        except: continue
        rows.append((d,ex,k,t,float(st or 0),lot))
sessions=sorted({r[0] for r in rows}); idx={s:i for i,s in enumerate(sessions)}
closes={}
for fn in os.listdir(RAW):
    if fn.startswith('ind_'):
        v=open(RAW+'/'+fn).read().strip()
        if v: closes[fn[4:-4]]=float(v)
byex=collections.defaultdict(lambda: collections.defaultdict(dict))
for d,ex,k,t,st,lot in rows:
    if t in ('CE','PE'):
        byex[ex][d][(k,t)]=(st, int(float(lot)) if lot else 0)
expiries=sorted({r[1] for r in rows})
weekly=[]
for i,e in enumerate(expiries):
    ed=datetime.date.fromisoformat(e); ok=False
    if i+1<len(expiries) and (datetime.date.fromisoformat(expiries[i+1])-ed).days<=10: ok=True
    if i>0 and (ed-datetime.date.fromisoformat(expiries[i-1])).days<=10: ok=True
    if ok and e in idx and e in closes: weekly.append(e)
CH=1.3
SBS=(1,2,3); OFFS=(-200,-100,0,100,200)
def cell(sb,off,legs,side,e):
    j=idx[e]
    if j-sb<0: return None
    entry=sessions[j-sb]; und=closes[entry]; d=byex[e].get(entry)
    if not d: return None
    ks=sorted({k for (k,t) in d})
    if not ks: return None
    atm=min(ks,key=lambda k:abs(k-und)); k=min(ks,key=lambda x:abs(x-(atm+off)))
    ce=d.get((k,'CE')); pe=d.get((k,'PE')); fin=closes[e]; pnl=0.0
    if legs in ('both','ce'):
        if ce is None: return None
        intr=max(0.0,fin-k); pnl += (ce[0]-intr) if side=='short' else (intr-ce[0])
    if legs in ('both','pe'):
        if pe is None: return None
        intr=max(0.0,k-fin); pnl += (pe[0]-intr) if side=='short' else (intr-pe[0])
    return pnl-CH
records={}
for sb in SBS:
    for off in OFFS:
        for legs in ('both','ce','pe'):
            for side in ('short','long'):
                arr=[]
                for e in weekly:
                    v=cell(sb,off,legs,side,e)
                    arr.append(None if v is None else round(v*10))
                records[f'{sb}|{off}|{legs}|{side}']=arr
entries={str(sb):[ (sessions[idx[e]-sb] if idx[e]-sb>=0 else None) for e in weekly] for sb in SBS}
# default detail: sb=2 off=0 both short
det=[]
for e in weekly:
    j=idx[e]; entry=sessions[j-2]; und=closes[entry]; d=byex[e].get(entry)
    if not d: continue
    ks=sorted({k for (k,t) in d})
    if not ks: continue
    atm=min(ks,key=lambda k:abs(k-und)); k=min(ks,key=lambda x:abs(x-atm))
    ce=d[(k,'CE')]; pe=d[(k,'PE')]; fin=closes[e]
    ic=max(0.0,fin-k); ip=max(0.0,k-fin)
    det.append([round(und*100),round(k),round(ce[0]*100),round(pe[0]*100),round(fin*100),round((ce[0]+pe[0]-ic-ip-CH)*10),ce[1]])
data=dict(meta=dict(sessions=len(sessions),first=sessions[0],last=sessions[-1],expiries=len(weekly),charges=CH,
                    files=len(sessions),firstExpiry=weekly[0],lastExpiry=weekly[-1]),
          dates=weekly, entries=entries, records=records, default=det,
          lots=[ (byex[e].get(sessions[idx[e]-2],{}).get((min(sorted({k for (k,t) in byex[e].get(sessions[idx[e]-2],{})}), key=lambda k:abs(k-closes[sessions[idx[e]-2]])),'CE'),(0,0))[1] if idx[e]-2>=0 and byex[e].get(sessions[idx[e]-2]) else 0) for e in weekly ],
          offsets=list(OFFS), sbs=list(SBS))
json.dump(data,open(OUT,'w'),separators=(',',':'))
print('bytes',os.path.getsize('app/data.json'))
p=[x[5]/10 for x in det]
print('n',len(p),'W',sum(1 for x in p if x>0),'mean',round(statistics.mean(p),1),'med',round(statistics.median(p),1),'best',round(max(p)),'worst',round(min(p)))
print('rupees',round(sum(x[5]/10*x[6] for x in det)))
