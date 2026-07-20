# 🎰 Top&Tanj

**სამდოლურიანი სლოტი, 27 მოგების კომბინაციით, Scatter ბონუსით და 10 უფასო დატრიალებით.**
*A three-reel slot with 27 ways to win, a scatter bonus and 10 free spins.*
*Слот на три барабана: 27 способов выиграть, скаттер-бонус и 10 фриспинов.*

[**▶ ითამაშე · Play the demo · Играть**](https://omarokrochelidze-cmd.github.io/Slotmachine/)

![Top&Tanj — მოგებული კომბინაცია](docs/win.webp)

> **ეს დემოა.** ბალანსი ვირტუალურია — რეალური ფული და გადახდის ინტეგრაცია არ არსებობს.
> **This is a demo.** The balance is virtual — no real money, no payment integration.
> **Это демо.** Баланс виртуальный — реальных денег и платёжной интеграции нет.

---

## 📸

| | |
|:--:|:--:|
| ![დოლურები](docs/reels.webp) | ![ტრიალი](docs/spin.webp) |
| **მოლოდინი** · Idle · Ожидание | **ტრიალი** · Spin · Вращение |
| ![მოგება](docs/win.webp) | ![გადახდის ცხრილი](docs/paytable.webp) |
| **მოგება** · Win · Выигрыш | **გადახდის ცხრილი** · Paytable · Таблица выплат |

<img src="docs/portrait.webp" width="300" alt="მობილური განლაგება">

ტელეფონზე ღილაკები ერთ რიგში ეწყობა და ფონი ისე იჭრება, რომ პერსონაჟები ორივე მხარეს ჩანდეს.

---

<details open>
<summary><b>🇬🇪 ქართული</b></summary>

## რა არის ეს

Top&Tanj არის სლოტ-მანქანის დემო: სამი დოლურა, სამი ხილული რიგი და
**27 მოგებული გზა**. სიმბოლოები და ვალუტა ქართულია (₾), განწყობა — ქალაქური და ხუმრობიანი.

**დამოკიდებულებების და build-ის გარეშე.** სურათები base64-ად არის ჩაშენებული, ამიტომ
თამაში `file://`-იდანაც ეშვება — სერვერი არ სჭირდება.

## როგორ ვითამაშო

1. დააყენე ფსონი ხაზზე **BET −** / **BET +** ღილაკებით (0.15-დან 5.00-მდე), ან **MAX BET**.
2. დააჭირე **SPIN** — ან *Space* კლავიატურაზე.
3. **AUTO** ავტომატურ ტრიალს რთავს: 10 / 20 / 50 / 100 / ∞.
4. სპინის დროს **SPIN** ღილაკი **STOP**-ად იქცევა — ბარაბნებს მყისვე აჩერებს.

## 27 გზა (და არა ხაზი)

პოზიციას დოლურაში **მნიშვნელობა არ აქვს** — მთავარია, სიმბოლო სამივე სვეტზე იყოს.
ყოველი სიმბოლოსთვის ითვლება, რამდენჯერ გვხვდება თითოეულ ბარაბანზე:

```
გზები = c₀ × c₁ × c₂          მაქსიმუმი 3 × 3 × 3 = 27
მოგება = გზები × კოეფიციენტი × ფსონი ხაზზე
```

## სკატერი და ბონუსი

სამი სკატერი თითოეულ მბრუნავ დოლურაზე მიმაგრებული: 🍺(პივა) პირველზე, ☕(ყავა) მეორეზე, 🍻(პივყავა) მესამეზე.
სამივეს ერთად დაჯდომა იძლევა **ფსონის 5×-ს მაშინვე + 10 უფასო ტრიალს**.
ბონუსის დროს ყოველი ტრიალი **გარანტირებულად მომგებიანია**, ხოლო ბონუსი თავად თავს ვეღარ იმეორებს, რეტრიგერი არ ვარდება.

## გაშვება

```
გახსენი index.html ბრაუზერში (ორმაგი დაწკაპუნება ან ტაბში ჩაგდება)
```

## სტრუქტურა

| ფაილი | რას შეიცავს |
|---|---|
| `index.html` | მარკაპი — დოლურები, ღილაკები, გვერდითი პანელი, მოდალები |
| `style.css` | მთელი სტილი — დესკტოპის, ტაბლეტის და ტელეფონის breakpoint-ებით |
| `slot.js` | თამაშის ძრავი — დოლურების ანიმაცია, მოგების მათემატიკა, ბონუსი |
| `sounds.js` | ხმის ძრავი (Web Audio) |
| `images.js` | სიმბოლოები და ფონი base64 data URI-ებად |

სკრიპტების **ჩატვირთვის რიგი მნიშვნელოვანია**: `images.js` → `slot.js` → `sounds.js`.

## ტექნიკური დეტალები

- **დოლურები:** თითოეული დამოუკიდებელ `requestAnimationFrame` ციკლში ტრიალებს და
  0 → 1 → 2 რიგით ჩერდება. თუ პირველ ორზე სკატერი დაჯდა, მესამე დამატებით ჩერდება —
  „დაძაბულობის" პაუზა.
- **მათემატიკა:** ყველა ფულადი ოპერაცია `+(x).toFixed(2)`-ზე გადის, რომ float-ის
  ცდომილება არ დაგროვდეს.
- **ხმა:** Web Audio API-ს სინთეზი, აუდიო-ფაილების გარეშე. `AudioContext` პირველი
  დაწკაპუნების შემდეგ ეშვება — ეს ბრაუზერის autoplay-პოლიტიკაა, არა ბაგი.
- **სიმბოლოს სიმაღლე CSS-იდან მოდის**, ხოლო JS ზომავს — ამიტომ breakpoint-ის
  შეცვლისას რიგები თავად სწორდება.

## ილუსტრაციები

სიმბოლოები და ფონები **AI-ით არის დაგენერირებული**.

</details>

<details>
<summary><b>🇬🇧 English</b></summary>

## What this is

Top&Tanj is a slot machine demo: three reels, three visible rows and **27 ways to win**.
The symbols and the currency are Georgian (₾), and the mood is city-comic.

**No dependencies, no build step.** The images are embedded as base64, so the game runs
straight off `file://` — no server required.

## How to play

1. Set the bet per line with **BET −** / **BET +** (0.15 to 5.00), or hit **MAX BET**.
2. Press **SPIN** — or *Space* on the keyboard.
3. **AUTO** starts auto-spin: 10 / 20 / 50 / 100 / ∞.
4. Mid-spin the **SPIN** button becomes **STOP** and slams the reels to a halt.

## 27 ways, not paylines

Position within a reel **does not matter** — only presence does. For each symbol, count
how many times it appears on each reel:

```
ways = c₀ × c₁ × c₂          max 3 × 3 × 3 = 27
win  = ways × multiplier × bet per line
```

## Scatters and the bonus

The three scatters are locked to one reel each: 🍺 on reel 1, ☕ on reel 2, 🍻 on reel 3.
Landing all three pays **5× the bet immediately plus 10 free spins**. During the bonus
every spin is a **guaranteed win**, and the bonus cannot re-trigger itself.

## Running it

```
Open index.html in a browser (double-click, or drag it into a tab)
```

## Structure

| File | Contents |
|---|---|
| `index.html` | Markup — reels, controls, side panel, modals |
| `style.css` | All styling, with desktop / tablet / phone breakpoints |
| `slot.js` | Game engine — reel animation, win maths, bonus round |
| `sounds.js` | Sound engine (Web Audio) |
| `images.js` | Symbols and background as base64 data URIs |

Script **load order is load-bearing**: `images.js` → `slot.js` → `sounds.js`.

## Technical notes

- **Reels:** each spins in its own `requestAnimationFrame` loop and they stop in order
  0 → 1 → 2. If scatters landed on the first two, the third gets an extra anticipation delay.
- **Maths:** every money operation goes through `+(x).toFixed(2)` so float drift never
  accumulates.
- **Sound:** Web Audio synthesis, no audio files. The `AudioContext` starts after the first
  click — that is browser autoplay policy, not a bug.
- **Symbol height comes from CSS** and is measured by JS, so rows realign themselves when a
  breakpoint flips.

## Artwork

The symbols and backgrounds are **AI-generated**.

</details>

<details>
<summary><b>🇷🇺 Русский</b></summary>

## Что это

Top&Tanj — демоверсия слот-машины: три барабана, три видимых ряда и **27 способов
выиграть**. Символы и валюта грузинские (₾), настроение — городское и ироничное.

**Без зависимостей и сборки.** Изображения встроены как base64, поэтому игра запускается
прямо с `file://` — сервер не нужен.

## Как играть

1. Задайте ставку на линию кнопками **BET −** / **BET +** (от 0.15 до 5.00) или **MAX BET**.
2. Нажмите **SPIN** — или *Space* на клавиатуре.
3. **AUTO** включает автоспин: 10 / 20 / 50 / 100 / ∞.
4. Во время вращения кнопка **SPIN** превращается в **STOP** и мгновенно останавливает барабаны.

## 27 способов, а не линии

Позиция внутри барабана **не имеет значения** — важно только наличие символа. Для каждого
символа считается, сколько раз он встречается на каждом барабане:

```
способы = c₀ × c₁ × c₂          максимум 3 × 3 × 3 = 27
выигрыш = способы × коэффициент × ставка на линию
```

## Скаттеры и бонус

Три скаттера закреплены каждый за своим барабаном: 🍺 на первом, ☕ на втором, 🍻 на третьем.
Все три сразу дают **5× ставки немедленно плюс 10 фриспинов**. Во время бонуса каждое
вращение — **гарантированный выигрыш**, а сам бонус повторно не запускается.

## Запуск

```
Откройте index.html в браузере (двойной клик или перетащите во вкладку)
```

## Структура

| Файл | Содержимое |
|---|---|
| `index.html` | Разметка — барабаны, кнопки, боковая панель, модальные окна |
| `style.css` | Все стили, с брейкпоинтами для десктопа / планшета / телефона |
| `slot.js` | Игровой движок — анимация барабанов, математика выплат, бонус |
| `sounds.js` | Звуковой движок (Web Audio) |
| `images.js` | Символы и фон в виде base64 data URI |

**Порядок загрузки скриптов критичен**: `images.js` → `slot.js` → `sounds.js`.

## Технические детали

- **Барабаны:** каждый вращается в собственном цикле `requestAnimationFrame`
  и останавливаются они по очереди 0 → 1 → 2. Если скаттеры выпали на первых двух,
  третий получает дополнительную паузу-интригу.
- **Математика:** все денежные операции проходят через `+(x).toFixed(2)`, поэтому
  погрешность float не накапливается.
- **Звук:** синтез через Web Audio API, без аудиофайлов. `AudioContext` стартует после
  первого клика — это политика автовоспроизведения браузера, а не баг.
- **Высота символа задаётся в CSS** и измеряется из JS, поэтому ряды сами
  выравниваются при смене брейкпоинта.

## Иллюстрации

Символы и фоны **сгенерированы ИИ**.

</details>

---

<sub>UI ტექსტი ინგლისურია · UI text is in English · Интерфейс на английском<br>
MIT © 2026 Omar Okrochelidze</sub>
