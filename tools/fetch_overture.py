"""Stap 0c: Overture Maps ophalen (wegen, adressen, zaken, water, gebruik van gebouwen; grotendeels OpenStreetMap). Alleen de blokken die het venster raken."""
import io,os,time,concurrent.futures as cf
import pyarrow as pa,pyarrow.parquet as pq,pyarrow.fs as fs,pyarrow.compute as pc
from stad import WSEN,DATA as D; W,S,E,N=WSEN
from bronnen.ophalen import haal,stop
f=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE') or os.environ.get('REQUESTS_CA_BUNDLE'))
LAGEN=[("buildings","building"),("transportation","segment"),("base","land_use"),("base","water"),("base","infrastructure"),("places","place"),("addresses","address")]
def uitgave():
    """de nieuwste uitgave; Overture bewaart alleen de laatste paar maanden, dus een vaste datum in dit script zou snel stuk zijn"""
    w=os.environ.get('OVERTURE'); return f'overturemaps-us-west-2/release/{w}' if w else max(i.path for i in f.get_file_info(fs.FileSelector('overturemaps-us-west-2/release')) if i.type==fs.FileType.Directory)
def bestanden(R,th,ty):
    """de bestanden die ons gebied raken, uit de index van Overture; is die er niet, dan alle bestanden van de laag (veel trager)"""
    global IDX
    if IDX is None:
        try: IDX=pq.read_table(io.BytesIO(haal(f"https://stac.overturemaps.org/{R.split('/')[-1]}/collections.parquet",'De index van Overture Maps',keer=3).content),columns=['collection','bbox','assets']).to_pylist()
        except Exception: IDX=[]
    l=[x['assets']['aws']['href'].split('amazonaws.com/',1)[1] for x in IDX if x['collection']==ty and x['bbox']['xmin']<E and x['bbox']['xmax']>W and x['bbox']['ymin']<N and x['bbox']['ymax']>S]
    return ['overturemaps-us-west-2/'+p for p in l] or [i.path for i in f.get_file_info(fs.FileSelector(f'{R}/theme={th}/type={ty}')) if i.is_file]
IDX=None
def one(path):
    for k in range(4):
        try:
            pf=pq.ParquetFile(f.open_input_file(path)); md=pf.metadata; idx={md.schema.column(i).path:i for i in range(md.num_columns)}
            out=[]
            for g in range(md.num_row_groups):
                r=md.row_group(g); s=lambda n:r.column(idx['bbox.'+n]).statistics
                if s('xmin').min<E and s('xmax').max>W and s('ymin').min<N and s('ymax').max>S:
                    t=pf.read_row_group(g); b=t['bbox']; x=lambda n:pc.struct_field(b,n)
                    m=pc.and_(pc.and_(pc.less(x('xmin'),E),pc.greater(x('xmax'),W)),pc.and_(pc.less(x('ymin'),N),pc.greater(x('ymax'),S)))
                    t=t.filter(m)
                    if t.num_rows or not out: out.append(t)   # ook een lege tabel, dan staan de kolommen vast
            return out
        except Exception as e: err=e; time.sleep(2**k)
    raise err
if __name__=='__main__':
    os.makedirs(D,exist_ok=True); R=None
    for th,ty in LAGEN:
        if os.path.exists(f'{D}/{ty}.parquet'): continue
        t0=time.time()
        try:
            R=R or uitgave(); fl=bestanden(R,th,ty)
            with cf.ThreadPoolExecutor(12) as ex: r=[t for o in ex.map(one,fl) for t in o]
            vol=[t for t in r if t.num_rows] or r[:1]
            T=pa.concat_tables(vol,promote_options='permissive') if vol else pq.ParquetFile(f.open_input_file(fl[0])).schema_arrow.empty_table()
            pq.write_table(T,f'{D}/{ty}.parquet.deel'); os.replace(f'{D}/{ty}.parquet.deel',f'{D}/{ty}.parquet'); print(ty,len(fl),T.num_rows,R.split('/')[-1],round(time.time()-t0),flush=True)
        except Exception as e: stop(f'Overture Maps ({ty}) geeft geen bruikbaar antwoord.\n  adres: s3://overturemaps-us-west-2/release\n  reden: {str(e)[:300]}\n  Wat al binnen is blijft staan: probeer het later nog eens met hetzelfde commando.')
