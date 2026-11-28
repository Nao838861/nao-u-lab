// 部隊を率いない話者。キーは img/faces/ の肖像ファイル名にも使う。
export const SUPPORTING_SPEAKERS = {
  mori_envoy: { name: '毛利の使者', side: 'W' },
  ishida_envoy: { name: '石田の使者', side: 'W' },
  yuasa_gosuke: { name: '湯浅五助', side: 'W' },
  ukita_retainer: { name: '宇喜多の家臣', side: 'W' },
  shimazu_rearguard_first: { name: '島津の兵', side: 'W' },
  shimazu_rearguard_next: { name: '島津の兵', side: 'W' },
  chojuin_moriatsu: { name: '長寿院盛淳', side: 'W' },
};

// [話者の id, 台詞, 出先で話す場合はその陣の id]。（ ）で始まる台詞は心の声。
export const LINES = {
  hidetada: [['ieyasu', '（秀忠はまだか……。あの3万8千が来れば、こんな戦は……）']],
  fog: [['ishida', '霧が晴れる……。全軍、構えよ！']],
  nukegake: [
    ['ii', '物見でござる！　前を通していただく！'],
    ['fukushima', 'おのれ井伊め、抜け駆けか！　先陣はこの福島ぞ！'],
  ],
  fukushima_first: [['fukushima', '先陣はこの福島正則！　宇喜多を蹴散らせ！']],
  fukushima_clash: [
    ['fukushima', '者ども、押せ！　宇喜多など押し潰せぇ！'],
    ['ukita', '退くな！　この秀家の前で、一歩も退くな！'],
  ],
  ishida_attack: [
    ['kuroda', '狙うは治部（三成）の首ひとつ！　笹尾山へ攻め上れ！'],
    ['sakon', '来るがいい。この左近がいる限り、一兵も通さぬ'],
  ],
  otani_front: [
    ['todo', '大谷の陣を破れ！　押して押して押しまくれ！'],
    ['yoshiharu', '父上の陣には指一本触れさせぬ！'],
  ],
  gamo_merge: [['gamo', 'これ以上は持たぬ……殿の本陣へ退け！']],
  ishida_fence: [['ishida', '柵を守れ！　鉄砲、放て！　ここを持ちこたえれば我らの勝ちだ！']],
  sakon_voice: [
    ['sakon', 'かかれ、かかれぇぇっ！'],
    ['kuroda', '（な、なんという声だ……兵の足がすくんでおる……！）'],
  ],
  sakon: [
    ['kuroda', '鉄砲衆、左近を狙え！　あの男さえ倒せば崩れる！'],
    ['sakon', 'ぐっ……！　まだだ……まだ……'],
  ],
  taiho: [['ishida', '大筒、放てぇっ！']],
  ishida_hold: [['ishida', '持ちこたえたぞ！　あとは松尾山と南宮山が動けば、東軍は袋の鼠だ！']],
  ishida_hold_early: [['ishida', '（小早川め……。だが、まだ毛利と島津がいる！）']],
  ieyasu_reserve: [
    ['ieyasu', '徳川の兵は動かさぬ。手柄は、豊臣の諸将に立てさせよ'],
    ['fukushima', '内府（家康）殿への忠義、この槍で見せてくれる！'],
  ],
  noroshi: [
    ['ishida', '狼煙を上げよ！　今こそ挟み撃ちの時！'],
    ['kobayakawa', '（……ど、どうする……どちらに付けば……）'],
    ['mori', '（下りたいが……前の吉川が動かぬ……！）'],
  ],
  noroshi_early: [['ishida', '狼煙を上げよ！　毛利殿、今こそ山を下りてくだされ！']],
  noroshi_open: [
    ['ishida', '狼煙を上げよ！　今こそ挟み撃ちの時！'],
    ['mori', '合図だ！　山を下りる支度をせよ！'],
  ],
  noroshi_early_open: [
    ['ishida', '狼煙を上げよ！　毛利殿、頼む！'],
    ['mori', '合図だ！　山を下りる支度をせよ！'],
  ],
  bento: [
    ['mori_envoy', '宰相（秀元）様、なぜ山を下りられぬのですか！'],
    ['mori', 'い、いま兵に弁当を食わせておる！'],
    ['kikkawa', '（毛利の家を守るには、こうするしかないのだ……）'],
  ],
  mori_descend: [['mori', '吉川が道を開けた！　全軍、山を下りよ！　家康の背後を突け！']],
  shimazu_envoy: [
    ['ishida_envoy', '笹尾山の味方が押されております。島津勢からも援軍を！'],
    ['toyohisa', '馬から下りもせず、伯父上の兵を出せと申すか。お引き取りあれ！'],
  ],
  mitsunari_visit: [
    ['ishida', '義弘殿、黒田勢が笹尾山に迫っております。島津の兵を、少しでもお貸しくだされ。', 'shimazu'],
    ['shimazu', '（笹尾山へ兵を割けば、ここに残る者は誰が守る。……わしはこの陣を動かぬ）'],
  ],
  shimazu_join: [['shimazu', 'よかろう。鬼島津の戦、見せてくれる！']],
  ieyasu_move: [['ieyasu', '本陣を前へ出せ！　皆の者、押せ、押せ！']],
  tsume: [
    ['ieyasu', 'せがれめに謀られたか……！'],
    ['kobayakawa', '（ど、どうする……どちらに付く……）'],
  ],
  toi_deppo: [
    ['ieyasu', '松尾山へ撃ちかけよ！　金吾（秀秋）に決めさせろ！'],
    ['kobayakawa', 'ひっ……！　な、内府殿がお怒りだ……！'],
  ],
  kobaya_betray: [
    ['kobayakawa', '狙うは大谷の陣！　全軍、かかれぇっ！'],
    ['otani', 'やはり来たか、金吾……！'],
  ],
  kobaya_early: [
    ['kobayakawa', '今だ！　大谷の陣へ、かかれ！'],
    ['otani', '早い……！　まだ戦が始まったばかりだというのに……！'],
  ],
  kobaya_neutral: [['kobayakawa', '（……動かぬ。どちらにも付かぬ……）']],
  kobaya_west: [['kobayakawa', '我らは豊臣の家の者！　藤堂を討て！']],
  otani_push: [
    ['otani', '金吾の寝返り、とうに読んでおったわ！　押し返せ！'],
    ['kobayakawa', 'な、なぜだ……！　数はこちらが何倍も多いのに……！'],
  ],
  four_betray: [
    ['wakisaka', '大谷を討て！'],
    ['otani', '脇坂までもか……！'],
  ],
  four_loyal: [['wakisaka', '我らは寝返らぬ！　大谷殿とともに、小早川を迎え撃て！']],
  yoshitsugu: [
    ['yuasa_gosuke', '殿、平塚殿からの歌にございます。「名のために　捨つる命は　惜しからじ　つひにとまらぬ　浮世と思へば」'],
    ['otani', '契りあらば　六つの巷に　待てしばし　おくれ先だつ　ことはありとも'],
    ['yuasa_gosuke', '殿の御首、決して敵には渡しませぬ……！'],
  ],
  konishi_flee: [['konishi', '……ここまでか。伊吹の山へ逃れよ！']],
  ukita_flee: [
    ['ukita', '金吾めを斬る！　離せ、離せぇっ！'],
    ['ukita_retainer', '殿、なりませぬ！　生きてこそでございます！'],
  ],
  mitsunari_flee: [['ishida', 'まだ終わらぬ……！　生きて、必ず再起してみせる！']],
  ishida_isolated: [['ishida', '（小西も宇喜多も崩れたか……。だが、まだ終わらぬ……！）']],
  sakon_last: [['sakon', '殿……さらば！']],
  shimazu_shoot: [['shimazu', '陣に入れるな！　味方であろうと撃て！']],
  shimazu_alone: [
    ['shimazu', '家康の本陣へ斬り込む。ここが我が死に場所よ'],
    ['toyohisa', '伯父上、兵がまだ旗の下におります。この者たちを誰が薩摩へ連れ帰るのです！'],
  ],
  breakout: [['shimazu', '……皆で薩摩へ帰るぞ。旗を上げよ！　退く道は、前だ！']],
  breakout_ieyasu: [
    ['shimazu', '目の前に家康の本陣……構うな、駆け抜けよ！'],
    ['ieyasu', '（……手負いの獣には手を出すな）'],
  ],
  pursuit: [
    ['ii', '義弘の首、この井伊直政が取る！'],
    ['honda', '逃がすな！　追え、追えぇ！'],
  ],
  sute_first: [['shimazu_rearguard_first', 'ここは我らが引き受け申す！　殿、お先に！']],
  sute_again: [['shimazu_rearguard_next', '次は我らが残る！　薩摩で会いましょうぞ！']],
  ii_wound: [['ii', 'ぐあっ……！']],
  honda_fall: [['honda', 'ぬうっ、馬が……！']],
  toyohisa_stand: [['toyohisa', '伯父上は行かれよ！　ここは豊久が引き受けた！']],
  toyohisa_die: [['toyohisa', '薩摩の意地……見せて……やった……ぞ……']],
  chojuin: [['chojuin_moriatsu', '我こそは島津兵庫頭（義弘）なり！　首を取って手柄にせよ！']],
  shimazu_escape: [['shimazu', '帰るぞ……薩摩へ']],
  nangu_withdraw: [['mori', '……退け。一戦も交えずに、か……']],
  east_win: [['ieyasu', '勝ったか……']],
  west_win: [['ishida', '勝った……！　豊臣の天下は守られたぞ！']],
  epi_capture: [['ishida', '（無念……）']],
  epi_gate: [
    ['fukushima', 'そのざまは何だ！'],
    ['ishida', 'そなたを生け捕りにできなかったのが、残念だ'],
  ],
  epi_kaki: [['ishida', '大志ある者は、最期まで命を惜しむものだ']],
  epi_execution: [['ishida', '筑摩江や　芦間に灯す　かがり火と　ともに消えゆく　我が身なりけり']],
  kubi: [['ieyasu', '勝って兜の緒を締めよ']],
};
