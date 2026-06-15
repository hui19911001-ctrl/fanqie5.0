export interface Quote {
  text: string;
  author: string;
}

export const COMMITTING_QUOTES: Quote[] = [
  { text: "要爱惜光阴，因为现今的世代邪恶。不要作糊涂人，要明白主的旨意如何。", author: "弗5:16-17" },
  { text: "看风的，必不撒种；望云的，必不收割。", author: "传11:4" },
  { text: "你们要爱惜光阴，用智慧与外人交往。", author: "西4:5" },
  { text: "凡事都有定期，天下万务都有定时。生有时，死有时；栽种有时，拔出所栽种的也有时。", author: "传3:1-2" },
  { text: "你所做的，要交托耶和华，你所谋的，就必成立。", author: "箴16:3" },
  { text: "哪怕是一瞬间的呼吸也要使之成为为了主，为了天国而珍惜并宝贵的时间。", author: "时间箴言" },
  { text: "建设天国，要做的事情很多。想尽办法奔跑又奔跑，以发出火花的眼神有力的攥紧双拳奔跑吧。", author: "时间箴言" },
  { text: "对我们来说惟有主和天国是我们的所望，为了这所望，让我们在生命的每一瞬间都来建设吧。", author: "时间箴言" },
  { text: "惨烈的风波即将过去，安息的顺风将我们驶入所望之地。", author: "时间箴言" }
];

export function getRandomQuote(): Quote {
  const index = Math.floor(Math.random() * COMMITTING_QUOTES.length);
  return COMMITTING_QUOTES[index];
}
