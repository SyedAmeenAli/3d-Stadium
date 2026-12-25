# tests/run.sh W H script...   runs the scripts side by side against the built page
export URL="file:///$(cygpath -m "$PWD")/site/index.html"; w=$1; h=$2; shift 2
for n in "$@"; do node tests/shot.mjs tests/$n.js $w $h & done; wait
