#!/bin/bash
# Model Whisper small (CTranslate2 int8) dari npm, karena HuggingFace biasanya diblokir.
# Pakai: bash setup_whisper.sh <folder_tujuan>
set -e
D=${1:-$HOME/wm}; mkdir -p $D/pk $D/m; cd $D/pk
pip install --break-system-packages -q faster-whisper
for i in 0 1 2 3; do npm pack @skillninja/shortmovie-telop-model-p$i --silent >/dev/null; done
for f in *.tgz; do mkdir -p x_$f; tar xzf $f -C x_$f; done
cp x_*p0*/package/{config.json,preprocessor_config.json,tokenizer.json,vocabulary.json,model.sha256} $D/m/
cat x_*p0*/package/model.bin.part0 x_*p1*/package/model.bin.part1 x_*p2*/package/model.bin.part2 x_*p3*/package/model.bin.part3 > $D/m/model.bin
cat $D/m/model.sha256; sha256sum $D/m/model.bin
echo "Model siap di $D/m"
