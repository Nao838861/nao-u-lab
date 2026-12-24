import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/epilogue.js',[("P.view.low = [.004 + .003 * e, 14, .00003];","P.view.low = [.004, 14 - 6 * e, .00003 - .00001 * e]; P.view.haze = 3 - 1.1 * e;")])
sub('site/js/main.js',[("on('enWord', 5.7, 9.0);","on('enWord', 5.7, 8.7);")])
