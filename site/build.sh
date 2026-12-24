#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
root=$PWD
out=$root/build/site
folio=$root/build/folio
rm -rf "$out"
mkdir -p "$out/editor"

blood build -o build/folio
blood build folio.wasm --target wasm32-unknown-unknown --emit cdylib --opt z -o "$out/folio.wasm"
chmod 644 "$out/folio.wasm"
cp wasm/folio.js examples/harbor.folio site/*.js site/style.css site/asap.woff2 site/mark.svg site/*.png site/sitemap.xml site/folio.webmanifest "$out"
cp site/editor/* "$out/editor"

parts=$(mktemp -d)
trap 'rm -rf "$parts"' EXIT
tab=$(printf '\t')
escape() { sed 's/&/\&amp;/g; s/</\&lt;/g; s/>/\&gt;/g'; }

cells() {
    awk -v sheet="[$2]" '
        /^\[/ { on = $0 == sheet }
        on && /^[A-Z]+[0-9]+/ { sub(/:$/, "", $1); split($1, part, "@"); print part[1] "\t" part[2] }' "$1" > "$parts/places"
    set --  "$1" "$2" $(cut -f1 "$parts/places" | sed "s/^/$2!/")
    file=$1
    shift 2
    "$folio" get "$file" "$@" --show label > "$parts/labels"
    paste "$parts/places" "$parts/labels" | escape
}

table() {
    cells "$1" "$2" | awk -F "$tab" -v sheet="$2" -v columns="$3" -v last="$4" -v follows="$parts/follows" -v beside="$parts/beside" '
        BEGIN {
            while ((getline line < follows) > 0) green[line] = 1
            while ((getline line < beside) > 0) { split(line, side, "\t"); extra[side[1]] = side[2] }
            count = split(columns, column, " ")
        }
        { label[$1] = $3; style[$1] = $2 }
        END {
            printf "<table class=\"grid %s\" data-sheet=\"%s\">\n<caption>%s</caption>\n<thead><tr><td></td>", tolower(sheet), sheet, sheet
            for (i = 1; i <= count; i++) printf "<th scope=\"col\" class=\"%s\">%s</th>", tolower(column[i]), column[i]
            print extra[0] "</tr></thead>\n<tbody>"
            for (row = 1; row <= last; row++) {
                printf "<tr><th scope=\"row\">%d</th>", row
                for (i = 1; i <= count; i++) {
                    at = column[i] row
                    kind = tolower(column[i])
                    words = style[at]
                    gsub(/\./, " ", words)
                    if (words != "") kind = kind " " words
                    if (label[at] ~ /^-?\$?[0-9][0-9,.]*%?$/) kind = kind " number"
                    if (label[at] ~ /^#/) kind = kind " error"
                    if (green[sheet "!" at]) kind = kind " follows"
                    if (sheet "!" at == "Rates!B5") kind = kind " chosen"
                    printf "<td class=\"%s\" data-at=\"%s\">%s</td>", kind, at, label[at]
                }
                print extra[row] "</tr>"
            }
            print "</tbody>\n</table>"
        }'
}

: > "$parts/beside"
"$folio" impact examples/harbor.folio Rates!B5 | awk 'NR > 1 { print $1 }' > "$parts/follows"
table examples/harbor.folio Rates "A B" 7 > "$parts/rates"

"$folio" csv examples/harbor.folio Editions!G1:G18 | tr -d '\r' | awk '
    BEGIN { print "0\t<td class=\"drawn\"></td>" }
    NR == 1 { print "1\t<td class=\"drawn header\"></td>"; next }
    NR < 14 { printf "%d\t<td class=\"drawn\"><i style=\"--net:%s\"></i></td>\n", NR, $0; next }
    { printf "%d\t<td class=\"drawn\"></td>\n", NR }' > "$parts/beside"
table examples/harbor.folio Editions "A B C D E F G H" 18 > "$parts/editions"

: > "$parts/follows"
"$folio" audit examples/checklist.folio | escape | awk '
    BEGIN {
        print "0\t<th scope=\"col\" class=\"formula\">Formula</th><th scope=\"col\" class=\"why\">What the audit says</th>"
        print "1\t<td class=\"formula header\"></td><td class=\"why header\"></td>"
        print "2\t<td class=\"formula\"></td><td class=\"why\"></td>"
    }
    /^Estimate!/ {
        row = $1
        gsub(/[^0-9]/, "", row)
        formula = $0
        sub(/^[^ ]* [^ ]* +/, "", formula)
        getline why
        sub(/^ +/, "", why)
        sub(/:.*/, "", why)
        printf "%d\t<td class=\"formula\">%s</td><td class=\"why\">%s</td>\n", row, formula, why
    }' > "$parts/beside"
table examples/checklist.folio Estimate "A B" 9 > "$parts/broken"

"$folio" csv examples/harbor.folio Editions!A2:A13 | tr -d '\r' | escape | awk '{ printf "<option>%s</option>", $0 }' > "$parts/choices"

"$folio" sweep examples/harbor.folio G2 D2 110 170 5 Rates!B5 4 6 5 | tr -d '\r' | awk -F, '
    NR == 1 {
        print "<table class=\"sweep\"><caption>What <b>Night ferry</b> earns</caption>"
        printf "<thead><tr><th scope=\"col\">Sold at</th>"
        for (i = 2; i <= NF; i++) { sub(/.*=/, "", $i); printf "<th scope=\"col\">$%.2f</th>", $i }
        print "</tr></thead><tbody>"
        next
    }
    {
        printf "<tr><th scope=\"row\">%s sold</th>", $1
        for (i = 2; i <= NF; i++) printf "<td>$%.2f</td>", $i
        print "</tr>"
    }
    END { print "</tbody></table>" }' > "$parts/sweep"

printf '1\t8\t\t-1000\n2\t12\t\t600\n3\t21\t\t650\n4\t15\t\t\n' | awk -F "$tab" '
    BEGIN {
        print "<table class=\"grid sample\"><caption>Bakery</caption><thead><tr><td></td>"
        for (i = 1; i <= 4; i++) printf "<th scope=\"col\">%s</th>", substr("ABCD", i, 1)
        print "</tr></thead><tbody>"
    }
    {
        printf "<tr><th scope=\"row\">%d</th>", NR
        for (i = 1; i <= 4; i++) printf "<td class=\"number\">%s</td>", $i
        print "</tr>"
    }
    END { print "</tbody></table>" }' > "$parts/sample"

"$folio" functions | sed 's/"/\&quot;/g' | escape | sed 's/&amp;quot;/\&quot;/g' | awk '
    NR % 3 == 1 { call = $0; name = $0; sub(/\(.*/, "", name) }
    NR % 3 == 2 { sub(/^ +/, ""); purpose = $0 }
    NR % 3 == 0 { sub(/^ +/, ""); printf "<li><button type=\"button\" data-example=\"%s\" title=\"%s: %s\">%s</button></li>\n", $0, call, purpose, name }' > "$parts/names"
count=$(wc -l < "$parts/names")

PATH=$root/build:$PATH
mkdir "$parts/desk"
cp examples/press.folio examples/harbor.folio "$parts/desk"
cd "$parts/desk"
show() {
    printf '$ folio %s\n' "$1"
    eval "folio $1" 2>&1 || :
}
{
    show "convert press.folio estimate.xlsx"
    show "get estimate.xlsx F5 B8"
    echo
    show "trace estimate.xlsx B8 | tail -5"
    echo
    show "seek harbor.folio G2 'Rates!B5' 600 1 10"
    echo
    show "preview harbor.folio 'Rates!B2' 0.55"
    echo
    show "calc '=NETWORKDAYS(DATE(2028,2,1),DATE(2028,2,29))'"
} | escape | sed 's/^\(\$ .*\)/<b>\1<\/b>/' > "$parts/session"
cd "$root"
rm -r "$parts/desk" "$parts/places" "$parts/labels" "$parts/follows" "$parts/beside"

set -- -e "s/{{size}}/$(awk -v bytes="$(wc -c < "$out/folio.wasm")" 'BEGIN { printf "%.1f", bytes / 1000000 }')/" -e "s/{{count}}/$count/" -e "s|{{choices}}|$(cat "$parts/choices")|"
rm "$parts/choices"
for part in "$parts"/*; do
    name=$(basename "$part")
    set -- "$@" -e "/^{{$name}}\$/{" -e "r $part" -e d -e "}"
done
sed "$@" site/index.html > "$out/index.html"

cd "$out"
files=$(find . -type f ! -name offline.js ! -name card.png ! -name sitemap.xml | LC_ALL=C sort)
sum=$(cat $files | cksum | cut -d' ' -f1)
sed "s|{{version}}|$sum|; s|{{files}}|$(echo $(echo $files | sed 's|\./||g; s|index\.html||g'))|" "$root/site/offline.js" > offline.js
if grep '{{' index.html offline.js; then exit 1; fi
