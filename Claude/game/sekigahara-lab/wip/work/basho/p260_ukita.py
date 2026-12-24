# 任意：宇喜多の崩れの専用カットも、実際に崩れている所で撮る。p260.py の後に、写しの根で python p260_ukita.py <kai のパス>
import sys; sys.path.insert(0, sys.argv[1]); from ed import J
m = J('main'); m.R("ukita_flee: { k: 'rout', seq: [0, 2, 3],", "ukita_flee: { k: 'rout', seq: [0, 2, 3], here: [['fukushima', 'terazawa', 'kobayakawa'], ['ukita']],"); m.save()
