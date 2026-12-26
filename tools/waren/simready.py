"""Tweede vel waren: voorwerpen uit NVIDIA SimReady Assets, omgezet naar het formaat van waren.bin (zie pak.py): data/waren2.bin en tex/waren2.webp.
Bron: https://huggingface.co/datasets/nvidia/simready-assets, (c) NVIDIA, licentie CC BY 4.0. Bewerkt: teruggebracht tot een licht model met gebakken kleur en schaduw.
Stappen, elk met de Python die erbij hoort. W = een werkmap buiten het project; de bron is onvertrouwd, dus altijd python -I:
  python -I simready.py haal W [naam ...]            alleen de nodige bestanden ophalen, vier tegelijk
  python -I simready.py lees W [naam ...]            USD -> W/ruw/<naam>.npz                        (usd-core, numpy)
  python -I simready.py bak  W deel delen [naam ...] licht model met gebakken kleur -> W/npz        (bpy, embreex, scipy, Pillow)
  python -I simready.py pak  W                       alles in waren2.bin en waren2.webp             (numpy, Pillow)
NOG NIET AF: het spel gebruikt dit pakket nog niet. Getest zijn haal, lees en bak op een proef van tien; pak is nog nooit gedraaid. Bekende gebreken uit die proef:
  - de verre versie (P2) valt uit elkaar bij kliko en wijnfles: apart uit het fijne model maken of veel meer driehoeken geven;
  - ronde dingen (appel, mok, deksel van de jam) zijn met 260-420 driehoeken van dichtbij hoekig; de rand van het jamdeksel is vlekkerig;
  - h= (voorkant naar +x) en s= (echte maat) zijn nog per ding na te lopen; de pylon is in de bron maar 23 cm hoog."""
import glob,gzip,json,math,os,re,struct,sys,time
import numpy as np
BRON='nvidia/simready-assets'
# naam in het spel, map in de bron, driehoeken, beeldmaat en eventueel: ru= me= vaste ruwheid en metaal, h= draaien om de staande as (graden, voorkant naar +x), kantel=[x,y] eerst omleggen, s= schaal,
# tint=1 lichte lak zodat het spel de kleur kiest, krat=[wand,bodem] open bak met vlakke wanden (gaten in de kleur, holte= hoe licht), weg= onderdelen die niet meegaan, vol=1 binnenkant bewaren, ver= driehoeken van de verre versie
LIJST='''
pylon construction_trafficCone_doubleBand_b01 480 224
pylon_klein construction_trafficCone_18inch_a01 440 192
afzetpaal construction_delineatorPost_chainHook_a01 420 192
kruiwagen construction_wheelbarrow_metal_a01 1900 384 ver=420
kliko_grijs trashCan_wheeled_black_a01 1100 288 ver=260
kliko_groen trashCan_wheeled_green_a01 1100 288 ver=260
kliko_blauw container_recycle_blue_wheeled_a01 1100 288 ver=260
kliko_pmd wasteManagement_recyclingBin_multiStream_a01 700 256 ver=200
parkbak cleaning_trashCan_rainCover_a01 800 256 ver=220
vuilniszak cleaning_garbageBag_b01 620 256 ver=190
pallet pallet_block_a01 420 256 ver=150
pallet_dozen pallet_composition_a59 900 448 ver=260
pallet_vol pallet_assembly_a02 620 448 ver=200
pallet_zeil pallet_assembly_b02 700 320 ver=200
kist_hout crate_plywood_a04 260 288 ver=90
krat crate_white_a01 0 256 krat=[.02,.02] holte=.22 tint=1
kist_fruit storage_crate_wooden_b01 560 288 ver=190
fruitdoos misc_box_oranges_a01 420 256 ver=150
doos1 box_cardboard_a03 90 208 ver=30
doos2 box_cardboard_b02 90 208 ver=30
doos3 box_cardboard_c02 90 208 ver=30
doos4 box_cardboard_d02 90 208 ver=30
doos_open box_cardboard_open_a05 160 224 ver=70
heftruck vehicle_forklift_red_c01 5200 640 ver=1500
steekwagen handTruck_convertible_steel_red_a01 1900 288 ver=480
palletwagen palletJack_lowProfile_a01 1700 320 ver=420
trapje ladder_step_aluminium_b02 1200 256 ver=360
fiets vehicle_bicycle_green_a01 4200 448 ver=1300
driewieler vehicle_tricycle_red_a01 2200 320 ver=560
vat_blauw drum_plastic_blue_a01 560 224 ver=180
vat_staal drum_steel_a01 520 224 ver=170
ibc ibcTank_a02 1800 384 ver=500
jerrycan tools_jerryCan_c01 560 192
emmer bucket_utility_gray_a02 620 192 tint=1
verfemmer pail_screwTop_white_glossy_a01 520 192
gladbord sign_wetFloor_a01 260 256 ver=80
mopemmer bucket_mop_a01 1500 256 ver=420
bezem cleaning_broom_c01 320 176
bezem_rood cleaning_broom_b01 320 160
appel_groen food_produce_apple_grannySmith_a01 260 144
appel_rood food_produce_apple_c01 260 144
avocado food_produce_avocado_b01 240 144
banaantros food_produce_banana_bunch_a01 640 208
paprika_rood food_produce_bellPepper_a01 420 176
paprika_oranje food_produce_bellPepper_d01 420 176
wortel_los food_produce_carrot_f01 240 144
mais food_produce_corn_a02 320 176
courgette food_produce_zucchini_a01 300 176
draakvrucht food_produce_dragonFruit_a01 520 176
aubergine food_produce_eggplant_a01 360 176
knoflook food_produce_garlic_c01 320 144
druiven food_produce_grape_a01 1300 208 ver=300
kiwi food_produce_kiwi_a06 200 128
kiwi_half food_produce_kiwi_a01 220 128
limoen food_produce_lime_a01 220 128
mango food_produce_mango_c01 260 144
champignon food_produce_mushroom_f01 280 144
ui_rood food_produce_onion_a01 280 144
sinaas_half food_produce_orange_a01 240 144
mandarijn food_produce_tangerine_a01 220 128
peer_groen food_produce_pear_k01 280 144
aardappel2 food_produce_potato_a01 220 144
pompoen_fles food_produce_squash_d01 320 176
pompoen food_produce_squash_f01 380 192
zoete_aardappel food_produce_sweetPotato_a01 260 144
tomaat_kroon food_produce_tomato_c01 380 160
kaas_gaten food_produce_cheese_a01 480 176
kaas_rood food_produce_cheese_b01 260 176
brie food_produce_cheese_e01 260 160
forel food_fish_rainbowTrout_a01 560 224
sardine food_fish_spottedSardine_a01 360 176
worst_droog food_sausage_cured_a01 560 192
brood_boeren grocery_bakery_bread_a01 460 256
brood_meel food_prepared_bread_farmerSourdough_a01 440 224
brood_spiraal food_prepared_bread_scoredSpiral_a01 420 224
brood_granen food_prepared_bread_multigrain_a01 440 224
brood_rozijn food_prepared_bread_raisinOat_a01 440 224
brood_zak food_packaged_bread_loaf_a01 640 256
bolletjes_zak food_packaged_bread_rolls_a01 640 256
bol_sesam food_prepared_bread_sesameBreadRoll_a01 240 160
krentenbol food_prepared_bread_raisinRoll_a01 260 160
stokbrood grocery_bakery_baguette_a01 360 224
stokbrood2 food_prepared_baguette_d01 360 224
chocobroodje grocery_bakery_croissant_chocolate_a01 400 192
palmier grocery_bakery_cookie_palmieres_a01 360 176
donut_roze food_prepared_donut_d01 380 160
donut_choco food_prepared_donut_e01 380 160
donut_suiker food_prepared_donut_i01 380 144
donut_wit food_prepared_donut_f01 380 160
cupcake_roze food_prepared_cupcake_a01 560 176
cupcake_choco food_prepared_cupcake_d01 560 176
cupcake_wit food_prepared_cupcake_c01 560 176
taart_aardbei food_prepared_cake_e01 340 176
taart_choco food_prepared_cake_a01 300 176
taartje food_prepared_cake_f01 440 176
taart_laag food_prepared_cake_h01 420 176
bagel food_prepared_bagel_g01 340 160
hotdog food_prepared_hotDog_d01 460 192
ontbijt_geel food_processed_boxed_cereal_a02 44 224 ver=16
ontbijt_groen food_processed_boxed_cereal_a05 44 224 ver=16
ontbijt_rood food_processed_boxed_cereal_a11 44 224 ver=16
ontbijt_wit food_processed_boxedCereal_d01 44 224 ver=16
ontbijt_zee food_processed_boxedCereal_j01 44 224 ver=16
koekjes food_processed_boxedFood_a01 120 208 ver=30
pastadoos food_processed_boxedFood_d01 44 208 ver=16
eetdoos food_processed_boxedFood_g01 44 192 ver=16
spaghetti food_packaged_pasta_spaghetti_a01 160 176 ver=40
blik_bonen food_canned_beans_a01 300 176
blik_fruit food_canned_fruit_a01 300 176
blik_soep food_canned_soup_a01 300 176
blik_tomaat food_processed_cannedFood_d01 340 176
chips_rood food_processed_chips_a01 280 192 ver=70
chips_geel food_processed_chips_b01 280 192 ver=70
chips_zwart food_processed_chips_h01 280 192 ver=70
chips_blauw food_processed_chips_k01 280 192 ver=70
reep_blauw food_processed_chocolate_h01 60 160 ver=16
reep_bruin food_processed_chocolate_b01 90 160 ver=20
mayo food_processed_condiment_b01 380 176
bbqsaus food_processed_condiment_a01 380 176
ketchup food_processed_ketchup_a01 380 176
jam food_processed_jam_b02 340 176
melk food_processed_milk_a01 90 192 ver=30
karnemelk food_processed_milk_e01 90 192 ver=30
vla food_processed_milk_g01 90 192 ver=30
melk_koe food_processed_milk_f01 120 192 ver=36
yoghurt food_processed_yogurt_a01 260 160
sap_geel food_beverage_boxedDrink_a01 120 192 ver=36
sap_rood food_beverage_boxedDrink_f01 120 192 ver=36
frisfles food_beverage_bottledDrink_c01 420 192
waterfles food_beverage_bottledWater_j01 440 192
bier_bruin food_beverage_beerBottle_i01 420 176
bier_groen food_beverage_beerBottle_l01 420 176
blikje_rood food_beverage_can_b01 320 160
blikje_zwart food_beverage_can_e01 320 160
blikje_vuur food_beverage_can_l01 320 160
koffiebeker food_beverage_coffeeCup_a02 380 176
koffiebeker2 food_beverage_coffeeCup_c01 380 176
wijn grocery_wine_whiteBottle_a01 400 192
gin food_beverage_ginBottle_a01 420 176
olijfolie grocery_condiment_oliveOil_bottled_a01 420 176
glansspray cleaning_windowSpray_a01 520 192
afwasmiddel cleaning_dishSoap_a01 420 176
doekjes cleaning_wipes_a01 380 192
zeep_geel cleaning_soapDispenser_a02 460 176
zeep_roze cleaning_soapDispenser_d01 360 144
spons cleaning_sponge_b01 70 128 ver=16
zeepje cleaning_barSoap_b01 180 112 ver=50
kaars decor_candle_a01 340 144
kandelaar decor_candle_g01 440 160
kandelaar_zwart decor_candle_d01 440 160
vaas decor_vase_a01 560 160
fotolijst decor_photoFrame_b01 120 176 ver=40
wandklok decor_wallClock_a01 320 192
mok_blauw kitchenware_mug_g01 420 176
mok_koffie kitchenware_mug_i01 420 176
mok_streep kitchenware_mug_m01 420 176
schaal dishware_bowl_plasticWhite_a01 380 128 tint=1
ketel_mint kitchenware_kettle_u01 700 208
ketel_blauw kitchenware_kettle_s01 700 208
waterkoker kitchenware_kettle_a01 700 208
kan_bloem kitchenware_jug_a01 480 192
kan_creme kitchenware_jug_f01 480 176
pan_groot cookware_pot_stainlessSteel_a02 640 192
pan_koper cookware_pot_copper_d01 640 192
koekenpan_rood kitchenware_pan_c01 440 176
theepot_utah dishware_utah_teapot_a01 600 192
koffiepot dishware_coffeeMaker_enamel_old_a01 760 224
emaille_mok dishware_teaset_mug_enamel_old_a01 380 176
snijplank utensil_servingBoard_wooden_a01 160 176 ver=50
suikerblik utensil_tin_vintage_sugar_a01 160 176 ver=40
rietmand storage_basket_willow_c02 900 224 ver=260
broodrooster appliance_toaster_a01 560 192
deurmat textileDecor_doormat_a01 16 224 ver=12
slipper misc_slipper_blueLeft_a01 420 176
tas_blauw personal_toteBag_a01 640 192
tas_sport personal_duffelBag_a01 900 224 ver=260
tas_ruit misc_bag_shoppingPlastic_a01 640 224 ver=200
tas_papier paperbag_a02 320 176 ver=100
boek1 decor_book_b02 60 176 ver=16
boek2 decor_book_b04 60 176 ver=16
boek3 decor_book_b05 60 176 ver=16
kookboek decor_book_cooking_a02 60 176 ver=16
kookboek2 decor_book_cooking_a05 60 176 ver=16
pak_papier pack_paper_office_blue_a01 60 176 ver=16
tijdschriften magazines_stack_a01 220 192 ver=60
notitieboek stationery_notePad_leather_a01 80 128 ver=16
schaar stationery_scissors_metal_a01 340 128
plakband misc_tape_dispenser_a01 420 144
stift stationery_marker_large_a01 180 112 ver=40
stiftendoos stationery_marker_alcohol_box_a01 120 144 ver=30
verfpot_blauw paint_container_jar_blue_c01 260 144
verfpot_groen paint_container_jar_green_a01 260 144
verfpot_roze paint_container_jar_pink_a01 260 144
boormachine powerTool_drill_b01 1100 224 ver=260
heteluchtpistool powerTool_heatGun_cordless_a01 1000 208 ver=240
hamer tool_hammer_a01 340 144
rubberhamer handTool_hammer_rubberMallet_a01 320 144
tang handTool_pliers_combination_a01 420 144
schroevendraaier handTool_screwdriver_slotted_65mm_a01 260 128
stanleymes handTool_knife_retractableBlade_a01 320 128
koffer storage_toolbox_carry_hardCase_c01 800 224 ver=220
gereedschapskist storage_toolbox_standard_hardCase_d01 800 224 ver=220
spuitbus paint_container_spraycan_a01 320 160
ducttape tool_tape_duct_a02 280 128
kubus toys_rubiksCube_a01 60 160 ver=12
batje misc_toy_pongPaddle_bat_a01 320 144
koptelefoon misc_headphones_a01 1000 192 ver=260
toetsenbord computer_keyboard_a01 60 256 ver=16
'''
KEUZE={}
for _l in LIJST.strip().split('\n'): _n,_m,_t,_p,*_e=_l.split(); KEUZE[_n]=(_m,int(_t),int(_p),{k:json.loads(re.sub(r'(?<![\d])\.(?=\d)','0.',v)) if re.match(r'[-\[.\d]',v) else v for k,v in(e.split('=',1) for e in _e)})
# ---------- 1. ophalen: alleen USD en kleur- en AO/ruwheidplaten, klein waar de bron een klein plaatje heeft
def halen(W,namen):
    import urllib.request,urllib.parse; from concurrent.futures import ThreadPoolExecutor
    API=f'https://huggingface.co/api/datasets/{BRON}/tree/main/%s?recursive=true'; RES=f'https://huggingface.co/datasets/{BRON}/resolve/main/'
    def open_(u):
        for k in range(5):
            try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=90).read(200_000_000)
            except Exception as e: f=e; time.sleep(2*(k+1))
        raise f
    def een(n):
        m=KEUZE[n][0]; d=f'{W}/dl/{n}'
        if os.path.exists(d+'/.klaar'): return
        F={x['path']:x['size'] for x in json.loads(open_(API%urllib.parse.quote(m))) if x['type']=='file'}
        for p,s in F.items():
            r=p[len(m)+1:]; q=p.lower(); b=q.rsplit('/',1)[1]
            if '.thumbs' in p or 'source_assets' in p or not r.startswith('simready_usd/') or re.search(r'mujoco|newton|physx|physics|runnables',q): continue
            if b.endswith(('.png','.jpg','.jpeg')):
                if re.search(r'(nor|normal|nrm|height|disp|emissive)[._]',b): continue
                a='{}/.thumbs/512x512/{}.png'.format(*p.rsplit('/',1)); p,s=(a,F[a]) if F.get(a,s)<s else (p,s)
                if re.search(r'(orm|rough|metal|_ao|occl|_rou|_r\.|_m\.)',b) and s>9e6: continue # te zwaar: dan telt de vaste ruwheid
            elif not b.endswith(('.usd','.usda','.usdc')): continue
            u=f'{d}/{r}'
            if not os.path.exists(u): os.makedirs(os.path.dirname(u),exist_ok=True); g=open_(RES+urllib.parse.quote(p)); open(u,'wb').write(g)
        open(d+'/.klaar','w').write(m); print(n,flush=True)
    with ThreadPoolExecutor(4) as p: list(p.map(een,namen))
# ---------- 2. lezen: alle zichtbare vlakken in meters, z omhoog, met uv en materiaal
def lezen(W,namen):
    from pxr import Usd,UsdGeom,UsdShade,Gf
    os.makedirs(W+'/ruw',exist_ok=True)
    for n in namen:
        try: een_lezen(W,n,Usd,UsdGeom,UsdShade)
        except Exception as e: print('FOUT',n,repr(e)[:300],flush=True)
def een_lezen(W,n,Usd,UsdGeom,UsdShade):
    d=f'{W}/dl/{n}/simready_usd'; f=sorted(glob.glob(d+'/*.usd*'),key=lambda f:(not os.path.basename(f).startswith('sm_'),f))[0]; st=Usd.Stage.Open(f); mpu=UsdGeom.GetStageMetersPerUnit(st); yup=UsdGeom.GetStageUpAxis(st)=='Y'; xf=UsdGeom.XformCache()
    MA=[]; MK={}; VV=[]; TT=[]; UU=[]; NN=[]; MM=[]; o=0; weg=KEUZE[n][3].get('weg')
    def bestand(a):
        if not a: return None
        p=a.resolvedPath or os.path.normpath(os.path.join(d,'payloads',a.path.replace('\\','/'))); p=p if '<UDIM>' in p or os.path.exists(p) else next(iter(glob.glob(f'{d}/**/{os.path.basename(p)}',recursive=True)),None); return p
    def waarde(s,*K):
        for k in K:
            i=s.GetInput(k)
            if i:
                a=i.GetValueProducingAttributes()
                if a and a[0].Get() is not None: return a[0].Get()
        return None
    def plaat(s,k): # de plaat achter een ingang van UsdPreviewSurface
        i=s.GetInput(k); b=i.GetConnectedSources()[0] if i and i.HasConnectedSource() else []
        for c in b: q=UsdShade.Shader(c.source.GetPrim()); return bestand(waarde(q,'file')),c.sourceName
        return None,None
    def materiaal(b,kl):
        k=str(b.GetPath()) if b else 'geen'+str(kl)
        if k in MK: return MK[k]
        m=dict(naam=k.rsplit('/',1)[-1],tex=None,orm=None,ruw=None,met=None,k=[.6,.6,.6] if kl is None else [float(c) for c in kl],dek=1.,alfa=None,glas=0,uv=[1,1,0,0,0],br=1.,add=0.,des=0.)
        if b:
            s=b.ComputeSurfaceSource('mdl')[0]; p=b.ComputeSurfaceSource()[0]; p=p if p and p.GetIdAttr().Get()=='UsdPreviewSurface' else None
            if s:
                idn=str(s.GetSourceAssetSubIdentifier('mdl') or ''); v=lambda *K:waarde(s,*K); m['glas']=int('Glass' in idn); m['tex']=bestand(v('diffuse_texture','albedo_texture','base_color_texture','glass_color_texture')); c=v('diffuse_color_constant','glass_color','base_color','diffuse_color','albedo_color')
                if c is not None: m['k']=[float(q) for q in c]
                t=v('diffuse_tint')
                if t is not None: m['k']=[float(a) for a in t] if m['tex'] else [a*float(q) for a,q in zip(m['k'],t)]
                elif m['tex']: m['k']=[1.,1.,1.]
                m['br']=float(v('albedo_brightness') or 1) if v('albedo_brightness') is not None else 1.; m['add']=float(v('albedo_add') or 0); m['des']=float(v('albedo_desaturation') or 0)
                m['orm']=bestand(v('ORM_texture')) if v('enable_ORM_texture') is not False else None; r=v('reflection_roughness_constant','frosting_roughness','roughness'); q=v('metallic_constant'); m['ruw']=None if r is None else float(r); m['met']=None if q is None else float(q)
                if v('enable_opacity'): m['dek']=float(v('opacity_constant') if v('opacity_constant') is not None else 1); a=bestand(v('opacity_texture')) if v('enable_opacity_texture') else None; m['alfa']=a or (m['tex'] if v('enable_opacity_texture') or 'alpha' in str(v('opacity_mode')) else None)
                sc,tr,ro=v('texture_scale'),v('texture_translate'),v('texture_rotate'); m['uv']=[float(sc[0]) if sc else 1,float(sc[1]) if sc else 1,float(tr[0]) if tr else 0,float(tr[1]) if tr else 0,float(ro or 0)]
            if p:
                t,_=plaat(p,'diffuseColor'); q,_=plaat(p,'roughness'); a,ch=plaat(p,'opacity')
                if not m['tex'] and t: m['tex']=t; m['k']=[1.,1.,1.]
                elif not m['tex'] and not s and waarde(p,'diffuseColor') is not None: m['k']=[float(c) for c in waarde(p,'diffuseColor')]
                m['orm']=m['orm'] or q; m['alfa']=m['alfa'] or a
                if m['ruw'] is None and not q and waarde(p,'roughness') is not None: m['ruw']=float(waarde(p,'roughness'))
                if m['met'] is None and not q and waarde(p,'metallic') is not None: m['met']=float(waarde(p,'metallic'))
                if not a and waarde(p,'opacity') is not None: m['dek']=min(m['dek'],float(waarde(p,'opacity')))
        MK[k]=len(MA); MA.append(m); return MK[k]
    for p in Usd.PrimRange(st.GetPseudoRoot(),Usd.TraverseInstanceProxies()):
        if not p.IsA(UsdGeom.Mesh): continue
        im=UsdGeom.Imageable(p); g=UsdGeom.Mesh(p)
        if im.ComputeVisibility()=='invisible' or im.ComputePurpose() not in('default','render') or weg and re.search(weg,str(p.GetPath()),re.I): continue
        P=np.array(g.GetPointsAttr().Get() or [],'f8').reshape(-1,3); c=np.array(g.GetFaceVertexCountsAttr().Get() or [],'i8'); I=np.array(g.GetFaceVertexIndicesAttr().Get() or [],'i8')
        if not len(P) or not len(c): continue
        M=np.array(xf.GetLocalToWorldTransform(p)); P=(P@M[:3,:3]+M[3,:3])*mpu; om=np.linalg.det(M[:3,:3])<0; om^=g.GetOrientationAttr().Get()=='leftHanded'
        if yup: P=np.stack([P[:,0],-P[:,2],P[:,1]],1)
        b0=np.concatenate([[0],np.cumsum(c)])[:-1]; F=np.repeat(np.arange(len(c)),np.maximum(c-2,0)); k=np.concatenate([np.arange(q-2) for q in c]) if c.max()>3 else np.zeros(len(F),'i8'); H=np.stack([b0[F],b0[F]+k+1,b0[F]+k+2],1).astype('i8') # hoeken per driehoek
        if om: H=H[:,::-1]
        def perhoek(v,i): return v[I[H]] if i in('vertex','varying') else v[H] if i=='faceVarying' else v[F][:,None].repeat(3,1) if i=='uniform' else np.broadcast_to(v[0],(len(H),3)+v.shape[1:])
        pv=UsdGeom.PrimvarsAPI(p); L=[v for v in pv.GetPrimvarsWithValues() if str(v.GetTypeName()) in('texCoord2f[]','float2[]','texCoord2d[]','texCoord2h[]')]; L.sort(key=lambda v:(v.GetPrimvarName()!='st',v.GetPrimvarName())); uv=np.zeros((len(H),3,2)); 
        if L: uv=perhoek(np.array(L[0].ComputeFlattened(),'f8').reshape(-1,2),L[0].GetInterpolation())
        kl=None; dc=pv.GetPrimvar('displayColor')
        if dc and dc.HasValue(): kl=np.array(dc.ComputeFlattened(),'f8').reshape(-1,3).mean(0)
        N=np.full((len(H),3,3),np.nan); a=g.GetNormalsAttr().Get(); ni=g.GetNormalsInterpolation(); q=pv.GetPrimvar('normals')
        if q and q.HasValue(): a=q.ComputeFlattened(); ni=q.GetInterpolation()
        if a is not None and len(a):
            a=np.array(a,'f8').reshape(-1,3)@np.linalg.inv(M[:3,:3]).T; a/=np.linalg.norm(a,axis=1,keepdims=True)+1e-12; a=np.stack([a[:,0],-a[:,2],a[:,1]],1) if yup else a
            try: N=perhoek(a,ni)
            except Exception: pass
        api=UsdShade.MaterialBindingAPI(p); mi=np.full(len(c),materiaal(api.ComputeBoundMaterial()[0] or None,kl))
        for s in api.GetMaterialBindSubsets():
            b=UsdShade.MaterialBindingAPI(s.GetPrim()).ComputeBoundMaterial()[0]
            if b: i=np.array(s.GetIndicesAttr().Get() or [],'i8'); mi[i[i<len(c)]]=materiaal(b,kl)
        VV.append(P); TT.append(I[H]+o); o+=len(P); UU.append(uv); NN.append(N); MM.append(mi[F])
    V,T,U,N,M=np.concatenate(VV),np.concatenate(TT),np.concatenate(UU),np.concatenate(NN),np.concatenate(MM)
    # platen in genummerde tegels (UDIM): elke tegel een eigen materiaal
    for i,m in enumerate(list(MA)):
        if not any(m[k] and '<UDIM>' in m[k] for k in('tex','orm','alfa')): continue
        w=np.where(M==i)[0]; t=np.floor(U[w].mean(1)+1e-6).astype('i8'); t[:,0]=np.clip(t[:,0],0,9); nr=1001+t[:,0]+10*np.maximum(t[:,1],0)
        for q in np.unique(nr):
            z=dict(m)
            for k in('tex','orm','alfa'):
                if m[k] and '<UDIM>' in m[k]: b=m[k].replace('<UDIM>',str(q)); z[k]=b if os.path.exists(b) else next(iter(glob.glob(f'{d}/**/{os.path.basename(b)}',recursive=True)),None)
            j=w[nr==q]; M[j]=len(MA); MA.append(z); U[j]-=[(q-1001)%10,(q-1001)//10]
    np.savez(f'{W}/ruw/{n}.npz',V=V.astype('f4'),T=T.astype('i4'),U=U.astype('f4'),N=N.astype('f4'),M=M.astype('i4'),mat=json.dumps(MA)); g=np.unique(M); print(n,len(T),'driehoeken',[round(float(v),3) for v in np.ptp(V,axis=0)],len(g),'materialen',''.join('g' if MA[i]['glas'] else 'a' if MA[i]['alfa'] or MA[i]['dek']<1 else 't' if MA[i]['tex'] else 'k' for i in g),flush=True)
# ---------- 3. bakken: licht model maken, uitvouwen, en met stralen kleur, schaduw, ruwheid en metaal overnemen van het fijne model
def bol(n): i=np.arange(n)+.5; z=1-2*i/n; a=i*2.399963; r=np.sqrt(1-z*z); return np.stack([r*np.cos(a),r*np.sin(a),z],1).astype('f4') # gelijk verdeelde richtingen
norm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
class Net:
    """driehoeken waar je stralen op kunt schieten; intern op maat 100, want de stralenzoeker rekent in enkele precisie"""
    def __init__(s,V,T):
        from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
        s.f=100/max(1e-9,float(np.ptp(V,axis=0).max())); s.m=V.mean(0); s.sc=rs.EmbreeScene(); TriangleMesh(s.sc,((V-s.m)*s.f).astype('f4'),T.astype('i4'))
    def raak(s,O,D): r=s.sc.run(((O-s.m)*s.f).astype('f4'),D.astype('f4'),query='INTERSECT',output=1); return r['primID'],r['u'],r['v'],r['tfar']/s.f
    def dicht(s,O,D,ver): return s.sc.run(((O-s.m)*s.f).astype('f4'),D.astype('f4'),dists=np.full(len(O),ver*s.f,'f4'),query='OCCLUDED')==0
class Plaat:
    """een plaat uit de bron, teruggebracht tot wat het vel nodig heeft"""
    def __init__(s,pad,soort,f):
        from PIL import Image; Image.MAX_IMAGE_PIXELS=20000**2; im=Image.open(pad); im=im.convert('RGBA' if soort=='alfa' else 'RGB') if im.mode!='I;16' else im.point(lambda v:v/256).convert('RGB'); f=int(max(1,min(f,min(im.size)//8 or 1))); im=im.reduce(f) if f>1 else im; a=np.asarray(im).astype('f4')/255
        s.a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4) if soort=='kleur' else a
    def lees(s,uv):
        h,w=s.a.shape[:2]; x=uv[:,0]*w-.5; y=(1-uv[:,1])*h-.5; x0=np.floor(x); y0=np.floor(y); fx=(x-x0)[:,None]; fy=(y-y0)[:,None]; x0=x0.astype('i8'); y0=y0.astype('i8'); q=lambda i,j:s.a[(y0+j)%h,(x0+i)%w]
        return (q(0,0)*(1-fx)+q(1,0)*fx)*(1-fy)+(q(0,1)*(1-fx)+q(1,1)*fx)*fy
def raster(UV,W):
    """welk punt van welke driehoek ligt onder elk beeldpunt"""
    t_=np.full((W,W),-1,'i4'); b_=np.zeros((W,W,3),'f4'); rand=np.full((W,W),-9.,'f4')
    for i,t in enumerate(UV*[W,-W]+[0,W]):
        x0,y0=np.maximum(np.floor(t.min(0)-1),0).astype(int); x1,y1=np.minimum(np.ceil(t.max(0)+1),W).astype(int); d=(t[1,0]-t[0,0])*(t[2,1]-t[0,1])-(t[2,0]-t[0,0])*(t[1,1]-t[0,1])
        if abs(d)<1e-9 or x1<=x0 or y1<=y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); u=((X-t[0,0])*(t[2,1]-t[0,1])-(t[2,0]-t[0,0])*(Y-t[0,1]))/d; v=((t[1,0]-t[0,0])*(Y-t[0,1])-(X-t[0,0])*(t[1,1]-t[0,1]))/d; b=np.stack([1-u-v,u,v],-1); hg=abs(d)/np.array([np.hypot(*(t[2]-t[1])),np.hypot(*(t[2]-t[0])),np.hypot(*(t[1]-t[0]))]); m=(b*hg).min(-1) # afstand tot de rand in beeldpunten
        k=(m>-.8)&(m>rand[y0:y1,x0:x1]); rand[y0:y1,x0:x1][k]=np.minimum(m[k],0); t_[y0:y1,x0:x1][k]=i; b=np.clip(b,0,1); b_[y0:y1,x0:x1][k]=(b/b.sum(-1,keepdims=True))[k]
    return t_,b_
def uitsmeren(a,vol,n):
    """lege beeldpunten vullen met hun buren, zodat verkleinen geen naden geeft"""
    a=a*vol[...,None]; v=vol.astype('f4')
    for _ in range(n):
        sa=np.zeros_like(a); sv=np.zeros_like(v)
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)): sa+=np.roll(a,(dy,dx),(0,1)); sv+=np.roll(v,(dy,dx),(0,1))
        k=(v==0)&(sv>0); a[k]=sa[k]/sv[k][:,None]; v[k]=1
        if v.all(): break
    m=vol>0; a[v==0]=a[m].mean(0) if m.any() else .5; return a
def openbak(lo,hi,dik,bodem,n=3,r=.03):
    """bak met afgeronde hoeken als licht model voor kratten met gaten: de gaten komen als donker in de kleur"""
    X,Y=(hi-lo)[:2]/2; c=(lo+hi)/2; ring=lambda d,z:[[c[0]+sx*(X-d-max(r-d,.004))+max(r-d,.004)*math.cos(a),c[1]+sy*(Y-d-max(r-d,.004))+max(r-d,.004)*math.sin(a),z] for q,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for a in [(q+k/n)*math.pi/2 for k in range(n+1)]]
    m=4*(n+1); V=ring(0,lo[2])+ring(0,hi[2])+ring(dik,hi[2])+ring(dik,lo[2]+bodem); T=[]
    for k in range(3):
        for i in range(m): j=(i+1)%m; a,b=k*m,(k+1)*m; T+=[[a+i,a+j,b+j],[a+i,b+j,b+i]]
    for i in range(1,m-1): T+=[[3*m,3*m+i,3*m+i+1],[0,i+1,i]]
    return np.array(V,'f8'),np.array(T)
def bakken(W,deel,delen,namen):
    import bpy; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from PIL import Image
    os.makedirs(W+'/npz',exist_ok=True)
    def net(naam,V,T):
        me=bpy.data.meshes.new(naam); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype('f4').ravel()); me.loops.add(len(T)*3); me.loops.foreach_set('vertex_index',T.astype('i4').ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start',np.arange(0,len(T)*3,3,dtype='i4')); me.polygons.foreach_set('loop_total',np.full(len(T),3,'i4')); me.update(calc_edges=True); me.validate(); o=bpy.data.objects.new(naam,me); bpy.context.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; return o
    def eruit(o,hoek=57):
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(hoek)); me=o.data; me.calc_loop_triangles(); n=len(me.loop_triangles); g=lambda c,k,m,t:(lambda a:(c.foreach_get(k,a),a)[1])(np.empty(m,t)); tl=g(me.loop_triangles,'loops',n*3,'i4'); vi=g(me.loops,'vertex_index',len(me.loops),'i4')[tl]; co=g(me.vertices,'co',len(me.vertices)*3,'f4').reshape(-1,3); cn=g(me.corner_normals,'vector',len(me.loops)*3,'f4').reshape(-1,3)[tl]; uv=g(me.uv_layers[0].data,'uv',len(me.loops)*2,'f4').reshape(-1,2)[tl] if me.uv_layers else None
        return co[vi].reshape(-1,3,3).astype('f8'),cn.reshape(-1,3,3).astype('f8'),None if uv is None else uv.reshape(-1,3,2).astype('f8'),vi.reshape(-1,3)
    def minder(o,doel):
        m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,doel/max(1,len(o.data.polygons))); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    def schoon(d): bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=d); bpy.ops.mesh.dissolve_degenerate(threshold=d*.2); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    for n in namen[deel::delen]:
        try: een_bakken(W,n,bpy,cKDTree,coo_matrix,connected_components,Image,net,eruit,minder,schoon)
        except Exception as e: import traceback; print('FOUT',n,repr(e)[:200],traceback.format_exc()[-300:].replace('\n',' | '),flush=True)
    print('KLAAR',flush=True)
def een_bakken(W,n,bpy,cKDTree,coo_matrix,connected_components,Image,net,eruit,minder,schoon):
    t0=time.time(); _,tri,px,x=KEUZE[n]; r=np.load(f'{W}/ruw/{n}.npz'); V,T,U,N,M=r['V'].astype('f8'),r['T'].astype('i8'),r['U'].astype('f8'),r['N'].astype('f8'),r['M']; MA=json.loads(str(r['mat'])); bpy.ops.wm.read_factory_settings(use_empty=True)
    for as_,h in zip((0,1,2),(*x.get('kantel',(0,0)),x.get('h',0))): # stand: eerst kantelen, dan om de staande as
        if h: a=math.radians(h); i,j=((1,2),(2,0),(0,1))[as_]; R=np.eye(3); R[i,i]=R[j,j]=math.cos(a); R[i,j]=-math.sin(a); R[j,i]=math.sin(a); V=V@R.T; N=N@R.T
    V*=x.get('s',1); mx=float(np.ptp(V,axis=0).max()); q=np.round(V/(mx*2e-5)).astype('i8'); _,e,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); V=V[e]; T=inv.ravel()[T]; k=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]); T,U,N,M=T[k],U[k],N[k],M[k]
    P=V[T]; g=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); opp=np.linalg.norm(g,axis=1)/2; k=opp>1e-14; T,U,N,M,P,g,opp=T[k],U[k],N[k],M[k],P[k],norm(g[k]),opp[k]; net0=Net(V,T)
    # wat van buiten te zien is, en aan welke kant; de rest hoeft niet in het lichte model
    R=bol(14 if len(T)>500000 else 26); R=R[R[:,2]>(-.12 if mx>.7 and not x.get('onder') else -2)]; c=P.mean(1); voor=np.zeros(len(T),'i4'); achter=np.zeros(len(T),'i4')
    for d in R: s=np.sign(g@d); s[s==0]=1; vrij=~net0.dicht(c+g*(s*mx*2e-5)[:,None],np.broadcast_to(d,c.shape),mx*4); voor+=vrij&(s>0); achter+=vrij&(s<0)
    om=achter>voor; T[om]=T[om][:,::-1]; U[om]=U[om][:,::-1]; N[om]=N[om][:,::-1]; g[om]*=-1; P=V[T]; z=(N*g[:,None]).sum(-1)<0; N[z]*=-1; kaal=~np.isfinite(N).all(-1)
    if kaal.any(): vn=np.zeros_like(V); np.add.at(vn,T.ravel(),np.repeat(g*opp[:,None],3,0)); vn=norm(vn)[T]; vn=np.where(((vn*g[:,None]).sum(-1)>.72)[...,None],vn,g[:,None]); N=np.where(kaal[...,None],vn,N)
    N=norm(N); zicht=(voor+achter>0) if not x.get('vol') else np.ones(len(T),bool); lo_,hi_=V[T[zicht]].min((0,1)),V[T[zicht]].max((0,1))
    # het lichte model
    if x.get('krat'): Vl,Tl=openbak(lo_,hi_,*x['krat']); o=net('lo',Vl,Tl)
    else:
        Z=T[zicht]; nr=connected_components(coo_matrix((np.ones(len(Z)*2,'i1'),(np.r_[Z[:,0],Z[:,1]],np.r_[Z[:,1],Z[:,2]])),shape=(len(V),)*2),directed=False)[1]; st=nr[Z[:,0]]; m=st.max()+1; a_=np.full((m,3),1e9); b_=-a_; [np.minimum.at(a_,st,V[Z[:,i]]) for i in range(3)]; [np.maximum.at(b_,st,V[Z[:,i]]) for i in range(3)]; groot=np.linalg.norm(b_-a_,axis=1)>mx*x.get('klein',.03); k=groot[st]; Z=Z[k] if k.sum()>20 else Z
        u,i=np.unique(Z,return_inverse=True); o=net('lo',V[u],i.reshape(-1,3)); schoon(mx*x.get('las',2e-4)); minder(o,tri); schoon(mx*1e-4)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); o.data.uv_layers.new(name='u') if not o.data.uv_layers else None; bpy.ops.uv.smart_project(angle_limit=math.radians(x.get('vouw',66)),island_margin=5/(px*2),area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT')
    Pl,Nl,UV,vi=eruit(o,x.get('hoek',50)); gl=np.cross(Pl[:,1]-Pl[:,0],Pl[:,2]-Pl[:,0]); al=np.linalg.norm(gl,axis=1)/2; gl=norm(gl); Nl=np.where((np.linalg.norm(Nl,axis=-1,keepdims=True)>.5),Nl,gl[:,None])
    # dichtheid van de platen ten opzichte van het vel
    W2=px*2; ruv=lambda a:np.abs((a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,2,0]-a[:,0,0])*(a[:,1,1]-a[:,0,1]))/2; dv=math.sqrt(max(1e-12,ruv(UV).sum()*W2*W2/al.sum())); PL={}
    def plaat(i,k,soort):
        m=MA[i]; p=m[k]
        if not p or not os.path.exists(p): return None
        if (p,soort) not in PL: w,h=Image.open(p).size; z=M==i; d=math.sqrt(max(1e-12,ruv(U[z]).sum()*abs(m['uv'][0]*m['uv'][1])*w*h/max(1e-12,opp[z].sum()))); PL[p,soort]=Plaat(p,soort,int(d/dv+.35))
        return PL[p,soort]
    def lees(pid,u,v):
        """kleur (lineair), dekking, schaduw, ruwheid en metaal op een punt van het fijne model"""
        b=np.stack([1-u-v,u,v],1); uv=(U[pid]*b[...,None]).sum(1); mi=M[pid]; K=np.zeros((len(pid),3)); D=np.ones(len(pid)); O=np.tile(np.array([1.,.5,0.]),(len(pid),1)); G=np.zeros(len(pid),bool)
        for i in np.unique(mi):
            z=mi==i; m=MA[i]; q=uv[z]*[m['uv'][0],m['uv'][1]]+[m['uv'][2],m['uv'][3]]; t=plaat(i,'tex','kleur'); k=t.lees(q) if t else np.ones((len(q),3))
            if t: k=k+(k@[[.2126],[.7152],[.0722]]-k)*m['des']; k=k*m['br']+m['add']
            K[z]=np.clip(k*np.array(m['k'][:3]),0,1); w=plaat(i,'orm','ruw'); e=np.tile(np.array([1.,.5 if m['ruw'] is None else m['ruw'],m['met'] or 0.]),(len(q),1))
            if w: a=w.lees(q); e=np.stack([np.ones(len(q)),a[:,0],np.full(len(q),m['met'] or 0.)],1) if re.search(r'rou',os.path.basename(m['orm']).lower()) else a[:,:3]
            O[z]=e; D[z]=m['dek']
            if m['alfa']: a=plaat(i,'alfa','alfa'); D[z]*=(a.lees(q)[:,3] if a.a[...,3].min()<.98 else a.lees(q)[:,0] if m['alfa']!=m['tex'] else 1) if a else 1
            if m['glas']: D[z]=.10; G[z]=True
        return K,D,O,G
    holte=x.get('holte')
    def haal(O0,D0,e1,e2):
        """vanaf e1 buiten het oppervlak naar binnen kijken; doorzichtige lagen tellen op"""
        L=len(O0); C=np.zeros((L,3)); T_=np.ones((L,3)); ORM=np.tile(np.array([1.,.5,0.]),(L,1)); PT=O0.copy(); HN=np.zeros((L,3)); raak=np.zeros(L,bool); klaar=np.zeros(L,bool); st=-e1*np.ones(L)
        for ronde in range(7):
            w=np.where(~klaar)[0]
            if not len(w): break
            p,u,v,t=net0.raak(O0[w]-D0[w]*st[w][:,None],-D0[w]) if False else net0.raak(O0[w]+D0[w]*(-st[w])[:,None],-D0[w]); s_=st[w]+t; ok=(p>=0)&((s_<e2)|raak[w]); klaar[w[~ok]]=True; w,p,u,v,s_=w[ok],p[ok],u[ok],v[ok],s_[ok]
            if not len(w): break
            ach=(g[p]*D0[w]).sum(1)<-.25; a=~ach|raak[w]; st[w]=s_+mx*3e-5; w,p,u,v,s_=w[a],p[a],u[a],v[a],s_[a]
            if not len(w): continue
            K,Dk,Om,G=lees(p,u,v); C[w]+=T_[w]*Dk[:,None]*K; T_[w]*=np.where(G[:,None],np.clip(K,.25,1)**.5*.92,1-Dk[:,None]); e=~raak[w]&(Dk>.08); i=w[e]; ORM[i]=Om[e]; ORM[i[G[e]],1]=np.minimum(ORM[i[G[e]],1],.12); PT[i]=O0[i]-D0[i]*s_[e][:,None]; b=np.stack([1-u-v,u,v],1)[e]; HN[i]=norm((N[p[e]]*b[...,None]).sum(1)); raak[i]=True; klaar[w[T_[w].max(1)<.05]]=True
        C+=T_*np.array([.42,.44,.45])*raak[:,None]; return C,ORM,PT,HN,raak
    def zoek(O0,D0):
        C,Om,PT,HN,r_=haal(O0,D0,mx*x.get('uit',.012),mx*x.get('in',.02))
        if holte is not None: # gat in de wand: verder kijken, en in de schaduw zetten
            w=np.where(~r_)[0]
            if len(w): a=haal(O0[w],D0[w],0,mx*2); C[w]=np.where(a[4][:,None],a[0]*holte,holte*.25); r_[w]=True; HN[w]=D0[w]
            return C,Om,PT,HN,r_
        for e1,e2 in((.04,.07),(.10,.16)):
            w=np.where(~r_)[0]
            if not len(w): break
            for a,b in zip((C,Om,PT,HN,r_),haal(O0[w],D0[w],mx*e1,mx*e2)): a[w]=b
        w=np.where(~r_)[0]
        if len(w): # niets te raken: het dichtstbijzijnde vlak
            if 'boom' not in PL: PL['boom']=cKDTree(P[zicht].mean(1)); 
            i=np.where(zicht)[0][PL['boom'].query(O0[w])[1]]; a=np.full(len(i),1/3); K,_,Oq,_=lees(i,a,a); C[w]=K; Om[w]=Oq; PT[w]=P[i].mean(1); HN[w]=N[i].mean(1)
        return C,Om,PT,HN,r_
    tt,bb=raster(UV,W2); vol=tt>=0; i=tt[vol]; b=bb[vol][:,:,None]; O0=(Pl[i]*b).sum(1); D0=norm((Nl[i]*b).sum(1)); D0=np.where(((D0*gl[i]).sum(1)>.2)[:,None],D0,gl[i]); C,Om,PT,HN,_=zoek(O0,D0)
    # schaduw in hoeken en holtes, met vaste richtingen zodat het niet ruist; glas geeft geen schaduw
    dicht=np.array([not m['glas'] and m['dek']>.6 for m in MA])[M]; net1=Net(V,T[dicht]) if 0<dicht.sum()<len(T) else net0; som=np.zeros(len(i)); vr=np.zeros(len(i)); H=np.where(((HN*D0).sum(1)>.1)[:,None],HN,D0); st=PT+H*mx*6e-4
    for d in bol(72):
        w=np.maximum(0,H@d-.02); k=np.where(w>0)[0]; som+=w
        if len(k): vr[k]+=w[k]*~net1.dicht(st[k],np.broadcast_to(d,(len(k),3)),mx*.6)
    ao=np.clip(vr/np.maximum(som,1e-6),0,1); s0=x.get('ao',.62); C=C*((1-s0)+s0*ao**.8)[:,None]*(.55+.45*np.clip(Om[:,:1],0,1))
    if x.get('tint'): l=C@np.array([.2126,.7152,.0722]); l=l/np.percentile(l,88)*.80; C=np.repeat(np.clip(l,0,1)[:,None],3,1)
    A=np.zeros((W2,W2,6)); A[vol,:3]=C*x.get('licht',1); A[vol,3:]=Om; w=vol.reshape(px,2,px,2).sum((1,3)); A=np.where(w[...,None]>0,A.reshape(px,2,px,2,6).sum((1,3))/np.maximum(w,1)[...,None],0); A=uitsmeren(A,w>0,max(8,px//12)); k=np.clip(A[...,:3],0,1); k=np.where(k<=.0031308,k*12.92,1.055*np.maximum(k,1e-6)**(1/2.4)-.055); Image.fromarray(np.round(np.clip(k,0,1)*255).astype('u1')).save(f'{W}/npz/{n}.png')
    # normaal van het fijne model, net binnen elke hoek gemeten; per hoekpunt samengevoegd waar het glad doorloopt
    nt=len(Pl); som=np.zeros((nt,3,3)); ru=np.zeros((nt,3,2))
    for f in(.72,.5): 
        for h in range(3): w=np.full(3,(1-f)/2); w[h]=f; O1=(Pl*w[None,:,None]).sum(1); a=haal(O1,gl,mx*.012,mx*.03); q=a[4]&((a[3]*gl).sum(1)>.25); som[:,h]+=np.where(q[:,None],a[3],Nl[:,h]); ru[:,h]+=np.where(q[:,None],a[1][:,1:],[-9,0])
    som=norm(som); Nf=som.copy(); pl_=np.round(Pl.reshape(-1,3)/(mx*1e-4)).astype('i8'); _,vv=np.unique(pl_,axis=0,return_inverse=True); vv=vv.ravel(); F=som.reshape(-1,3); order=np.argsort(vv); gr=np.split(order,np.where(np.diff(vv[order]))[0]+1); ho=math.cos(math.radians(x.get('glad',38))); opw=np.repeat(al,3); uit=F.copy()
    for G_ in gr:
        d=F[G_]@F[G_].T>ho
        uit[G_]=norm((d[:,:,None]*(F[G_]*opw[G_][:,None])[None]).sum(1))
    Nf=uit.reshape(nt,3,3); Nf=np.where(((Nf*gl[:,None]).sum(-1)>-.05)[...,None],Nf,Nl); o3=A[...,3:]; uvk=UV.mean(1,keepdims=True)*.25+UV*.75; X=np.clip((uvk[...,0]*px).astype(int),0,px-1); Y=np.clip(((1-uvk[...,1])*px).astype(int),0,px-1); K=np.clip(o3[Y,X][...,1:],0,1); K=np.stack([np.clip(np.round(K[...,0]*12)/12,.08,1),np.round(K[...,1]*4)/4],-1)
    if 'ru' in x: K[...,0]=x['ru']
    if 'me' in x: K[...,1]=x['me']
    m=np.array([(lo_[0]+hi_[0])/2,(lo_[1]+hi_[1])/2,lo_[2]]) if not x.get('nul') else np.zeros(3); draai=lambda a:a[...,[0,2,1]]*[1,1,-1]; wa=np.repeat(al,3); ruw=float((K[...,0].ravel()*wa).sum()/wa.sum()); met=float((K[...,1].ravel()*wa).sum()/wa.sum())
    uit=dict(P=draai(Pl-m).reshape(-1,3),N=draai(Nf).reshape(-1,3),UV=(UV*[1,-1]+[0,1]).reshape(-1,2),K=K.reshape(-1,2),ru=round(ruw,2),me=round(met,2),px=px)
    # versie voor op afstand: hetzelfde vel, veel minder driehoeken
    doel=x.get('ver') or max(24,min(int(nt*.3),170))
    if doel<nt*.8 and not x.get('krat'): schoon(mx*1e-4); minder(o,doel)
    P2,N2,UV2,_=eruit(o,55); k2=cKDTree(Pl.mean(1)).query(P2.mean(1))[1]; uit.update(P2=draai(P2-m).reshape(-1,3),N2=draai(N2).reshape(-1,3),UV2=np.clip(UV2*[1,-1]+[0,1],0,1).reshape(-1,2),K2=np.repeat(K[k2].mean(1),3,0)); np.savez(f'{W}/npz/{n}.npz',**uit)
    print(n,len(T),'->',nt,len(P2),'px',px,'maat',[round(float(v),3) for v in hi_-lo_],'ru',round(ruw,2),'me',round(met,2),'vel',round(float(vol.mean()),2),f'{time.time()-t0:.0f}s',flush=True)
# ---------- 4. inpakken: als pak.py, met drie verschillen: grote dingen krijgen een schaal (veertiende getal in de kop), en ruwheid en metaal staan per hoekpunt in een extra blok achteraan
def pakken(W,B=4096,H=4096):
    from PIL import Image
    UIT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../game'); L0=[]
    for n in KEUZE:
        f=f'{W}/npz/{n}.npz'
        if os.path.exists(f): d=np.load(f); L0.append((n,{k:d[k] for k in d.files},Image.open(f[:-4]+'.png').convert('RGB')))
    L0.sort(key=lambda q:(-q[2].width,q[0]))
    def pas(L):
        plek={}; vrij=[(0,0,B,H)]
        for n,d,im in L: # maxrects: kleinste restmaat eerst
            s=im.width+4; k=min((v for v in vrij if v[2]>=s and v[3]>=s),key=lambda v:(v[1]+s,min(v[2]-s,v[3]-s)),default=None)
            if not k: return None
            X,Y=k[0],k[1]; plek[n]=(X+2,Y+2); N=[]
            for x,y,w,h in vrij:
                if X>=x+w or X+s<=x or Y>=y+h or Y+s<=y: N.append((x,y,w,h)); continue
                if X>x: N.append((x,y,X-x,h))
                if X+s<x+w: N.append((X+s,y,x+w-X-s,h))
                if Y>y: N.append((x,y,w,Y-y))
                if Y+s<y+h: N.append((x,Y+s,w,y+h-Y-s))
            N=[q for q in set(N) if q[2]>60 and q[3]>60]; vrij=[a for a in N if not any(a!=b and b[0]<=a[0] and b[1]<=a[1] and b[0]+b[2]>=a[0]+a[2] and b[1]+b[3]>=a[1]+a[3] for b in N)]
        return plek
    f=1.
    while True:
        L=[(n,d,im if f==1 else im.resize((int(im.width*f)//4*4,)*2,Image.LANCZOS)) for n,d,im in L0]; plek=pas(L)
        if plek: break
        f-=.01
    hoog=max(plek[n][1]+im.width+2 for n,_,im in L); print('schaal',round(f,2),'gebruikt tot',hoog); vel=Image.new('RGB',(B,H),(128,120,110)); hd={}; PS=[];NS=[];US=[];IS=[];KS=[]; v0=i0=0
    for n,d,im in L:
        s=im.width; x,y=plek[n]; vel.paste(im.resize((s+4,s+4)),(x-2,y-2)); vel.paste(im,(x,y)); r=[]; sc=max(1.,float(max(np.abs(d['P']).max(),np.abs(d['P2']).max()))/.65)
        for a,b,c,k in(('P','N','UV','K'),('P2','N2','UV2','K2')): # dichtbij en op afstand
            P=np.round(d[a]/(2e-5*sc)).astype('i4'); assert np.abs(P).max()<32767,n; q=np.concatenate([P,np.round(d[b]*127).astype('i4'),np.round((d[c]*s+[x,y])/[B,H]*65535).astype('i4'),np.round(d[k]*255).astype('i4')],1); u,inv=np.unique(q,axis=0,return_inverse=True); T=inv.ravel().reshape(-1,3); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
            o=np.full(len(u),-1); w=T.ravel(); _,e=np.unique(w,return_index=True); v=w[np.sort(e)]; o[v]=np.arange(len(v)); u=u[v]; T=o[T]; assert len(u)<65536,n # punten in volgorde van gebruik: kleiner na het inpakken en sneller te tekenen
            PS.append(u[:,:3].astype('<i2')); NS.append(u[:,3:6].astype('i1')); US.append(u[:,6:8].astype('<u2')); KS.append(u[:,8:].astype('u1')); IS.append(T.astype('<u2').ravel()); r+=[v0,len(u),i0,T.size]; v0+=len(u); i0+=T.size
        lo,hi=d['P'].min(0),d['P'].max(0); hd[n]=[*r[:4],round(float(d['ru']),2),round(float(d['me']),2),*[round(float(v),3) for v in(hi-lo)],*r[4:]]+([round(sc,5)] if sc>1 else [])
    J=json.dumps(hd,separators=(',',':')).encode(); J+=b' '*(-(len(J)+4)%4); R=struct.pack('<I',len(J))+J+b''.join(np.concatenate(q).tobytes() for q in(PS,NS,US,IS,KS)); open(UIT+'/data/waren2.bin','wb').write(gzip.compress(R,9)); vel.save(UIT+'/tex/waren2.webp',quality=82,method=6)
    print(len(L),'waren',v0,'punten',i0//3,'driehoeken',os.path.getsize(UIT+'/data/waren2.bin')//1024,'KB',os.path.getsize(UIT+'/tex/waren2.webp')//1024,'KB')
if __name__=='__main__':
    stap,W,*a=sys.argv[1:]; os.makedirs(W,exist_ok=True)
    if stap=='haal': halen(W,a or list(KEUZE))
    elif stap=='lees': lezen(W,a or list(KEUZE))
    elif stap=='bak': bakken(W,int(a[0]),int(a[1]),a[2:] or list(KEUZE))
    elif stap=='pak': pakken(W)
