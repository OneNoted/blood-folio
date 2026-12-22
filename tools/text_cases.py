import random
import sys

from compare import check


def cases():
    rng = random.Random(1837)
    alphabet = 'øÅäåTtkEe水花NB-123é'
    batch = []
    for _ in range(20):
        word = ''.join(rng.choices(alphabet,k=rng.randint(9,24)))
        a = rng.randrange(1,len(word)-1)
        n = rng.randrange(1,len(word)-a+2)
        letter = rng.choice(word)
        batch += [
            (f'LEFT("{word}",{n})',word[:n]),
            (f'RIGHT("{word}",{n})',word[-n:]),
            (f'MID("{word}",{a},{n})',word[a-1:a-1+n]),
            (f'LEN("{word}")',len(word)),
            (f'FIND("{letter}","{word}")',word.index(letter)+1),
            (f'SEARCH("{letter}","{word}")',word.upper().index(letter.upper())+1),
            (f'SUBSTITUTE("{word}","{letter}","**")',word.replace(letter,"**")),
            (f'REPLACE("{word}",{a},{n},"z")',word[:a-1]+"z"+word[a-1+n:]),
            (f'UPPER("{word}")',word.upper()),
            (f'LOWER("{word}")',word.lower()),
            (f'UNICODE("{word}")',ord(word[0])),
            (f'UNICHAR({ord(letter)})',letter),
        ]
    batch += [('TRIM("  left     right  ")',"left right"),
              ('REPT("山",9)',"山"*9),
              ('CONCATENATE("A",7,"L")',"A7L"),
              ('TEXTJOIN("-",TRUE,Boxes!A1:C2)',"Gate-A-D-8"),
              ('TEXTJOIN("-",FALSE,Boxes!A1:C2)',"Gate--A-D--8"),
              ('CONCAT(Boxes!A1:C2)',"GateAD8"),
              ('EXACT("AbC","aBc")',False),
              ('VALUE("45%")',0.45),
              ('CLEAN(Boxes!A3)',"AA33"),
              ('SEARCH("a?c","xxAbcy")',3)]
    return batch,'[Boxes]\nA1 Gate\nC1 A\nA2 D\nC2 8\nA3: "A\\tA\\n33"\n'


if __name__ == "__main__":
    check(*cases(),external="--libreoffice" in sys.argv)
