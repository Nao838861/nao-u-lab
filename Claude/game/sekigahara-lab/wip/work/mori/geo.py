import urllib.request,urllib.parse,json,time
for q in ["真禅院 垂井町","南宮大社","南宮山 岐阜","吉川広家陣跡","毛利秀元陣跡","安国寺恵瓊陣跡"]:
    u='https://nominatim.openstreetmap.org/search?'+urllib.parse.urlencode(dict(q=q,format='json',limit=3))
    for r in json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'map-check/1.0'}),timeout=15)): print(q,r['lat'],r['lon'],r['type'],r['display_name'][:50])
    time.sleep(1)
