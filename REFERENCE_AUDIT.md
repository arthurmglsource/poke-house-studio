# Poke House — auditoria da referência

## Referência observada

A página MotionSites disponibiliza uma captura em vídeo da experiência. O vídeo e o prompt anexo serviram para verificar a composição e os estados visíveis. A física de arrastar, a finalização completa e o comportamento móvel do original foram descritos no prompt. A referência pública consultada disponibilizava a gravação.

- Abertura com caixa fechada no centro, texto à esquerda e bancada metálica a preencher o ecrã. O protótipo anima a tampa durante 520 ms e revela as estações com intervalos de 60 ms.
- Na cena 16:9, o prompt situa as duas colunas de bandejas à esquerda, os três frascos acima do bowl, a caixa de dois compartimentos no centro e os extras à direita. O protótipo usa uma bancada fluida com as mesmas zonas e três separadores no telemóvel.
- A referência usa uma luva com estados aberto, apontar e agarrar. A versão Poke House usa uma luva rosa, arrasto com inércia visual e zonas de largada assinaladas.
- O bowl aceita primeiro a base. As porções são posicionadas pelas coordenadas de largada, ajustadas ao interior e animadas com acomodação de 420 ms. O molho é desenhado em Canvas sobre as porções.
- A finalização distribui o acabamento antes de mostrar o talão, após 680 ms. O talão anima as linhas e calcula os valores a partir da composição e do modo de entrega. O checkout decorre no navegador.

[MotionSites](https://motionsites.ai/?prompt=poke-builder) · [Vídeo e prompt no UI Discovery](https://uidiscovery.com/motionsites/poke-builder)

## Identidade e menu

O menu português publica a paleta bordô #561621, rosa #FFD7E8 e creme #F5F6E6 e usa Special Gothic e Special Gothic Expanded One. O logótipo e as fotos dos acompanhamentos têm origem nessa página. A caixa, o bowl e os frascos são adereços produzidos para o conceito. As porções e bandejas usam imagens isoladas, incluindo recursos genéricos da referência e composições adicionais.

Arroz de sushi, Juicy Salmon, Atum, Abacate Hass, Edamame, Couve roxa e House Ponzu aparecem nos bowls Sunny Salmon e Spicy Tuna. Os restantes bowls confirmam Pepino, Cenoura, Goma Wakame, Manga, Tomate cherry, Frango Teriyaki, Quinoa, Sriracha Mayo, Molho Teriyaki, sementes de sésamo e cebola frita. A secção de acompanhamentos inclui Edamame, Sweet Potatoes & Mayo e Crispy Shrimp. A disponibilidade de cada ingrediente na personalização varia por loja e ficou por confirmar. Todos os preços apresentados são demonstrativos.

[Menu Poke House Portugal](https://poke-house.com/pt-pt/menu/)

## Executar

Extrai a pasta completa e abre `index.html` no navegador. O protótipo usa HTML, CSS, JavaScript e recursos locais. O checkout é uma simulação local.

## Validação

O Playwright com Chrome verificou a abertura, ajuda, bloqueio sem base, largada de porções, desfazer, desenho em Canvas, acabamento, acompanhamento, total de 15,75 €, entrega com total de 19,75 €, confirmação e reinício. Correu em 1440 × 900 com rato e em 390 × 844 com toque emulado, sem erros de execução ou de carregamento. A abertura direta de `index.html`, o arrasto por toque e a segunda página de ingredientes foram verificados separadamente.
