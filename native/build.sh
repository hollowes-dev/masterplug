# Compila o motor no Linux (pip install ziglang). Gera bin/engine-arm64 e bin/engine-x64
cd "$(dirname "$0")"; mkdir -p lib ../bin; cp AS.tbd lib/libAS.tbd; cp CF.tbd lib/libCF.tbd
for a in arm64:aarch64 x64:x86_64; do python3 -m ziglang cc -target ${a#*:}-macos.11.0 -O2 -s -Wall engine.c mac.c -Llib -lAS -lCF -o ../bin/engine-${a%:*} || exit 1; ${RCODESIGN:-rcodesign} sign --binary-identifier br.masterlive.plug.engine ../bin/engine-${a%:*} >/dev/null 2>&1 || exit 2; done
rm -rf lib; rm -f ../test/engine-mock; gcc -Wno-misleading-indentation -O1 -g -fsanitize=address,undefined -Wall engine.c mock.c -o ../test/engine-mock
