"""その2の共通設定。中間ファイルは空きのあるシステムドライブへ。"""
from pathlib import Path
import os,sys,tempfile,json
HERE=Path(__file__).resolve().parent
GPT=HERE.parents[1]
FIRST=HERE.parent/'rtype_episode1'
sys.path.insert(0,str(FIRST))
import voice
WORK=Path(os.getenv('RT2_WORK',str(Path(tempfile.gettempdir())/'naou_rtype2_v8')))
WORK.mkdir(exist_ok=True,parents=True)
DEST=Path(os.getenv('RT2_OUTPUT',str(Path.home()/'Videos/R-Type/episode2/v8')))
BASE=GPT/'game/rtype_mmc3'
INTRO_START=51.12
INTRO_NORMAL=2.25
BOSS_PLAY=84.0
GAME=BASE/'b36/capture/B36-Blue.mp4'
PRE=FIRST/'out/v13'
CH=[('intro','MMC3で動いてしまった'),('green','緑のマスの盲点'),('rom','灰色の壁'),('tiles','光る芯と隣の黒'),('broken','上下の構造物'),('delta','差分更新の答え合わせ'),('ring','回転リングの5コマ目'),('last','尻尾と泡'),('total','1面の、その先')]
def script():
    voice.ROOT=HERE
    voice.OUT=WORK
    voice.CACHE=WORK/'voice'
    speech=voice.speech
    def talk(line):
        for a,b in [('縦横2枚','縦横にまい'),('16,384','いちまんろくせんさんびゃくはちじゅうよん'),('MMC3','エムエムシースリー'),('その2。','そのに。'),('5コマ目','ごこまめ'),('4枚','よんまい'),('4マス','よんます'),('2面','にめん'),('3面','さんめん'),('26マス','にじゅうろくます'),('4分の1','よんぶんのいち'),('16ドット','じゅうろくドット'),('1、2、3、4。','いち、に、さん、よん。'),('弧','こ'),('爪','つめ'),('絵柄','えがら')]:
            line=line.replace(a,b)
        return speech(line)
    voice.speech=talk
    voice.generate()
def timeline():
    return json.loads((WORK/'timing.json').read_text(encoding='utf8'))
if __name__=='__main__':script()
