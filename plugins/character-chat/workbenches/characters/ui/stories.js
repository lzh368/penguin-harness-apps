// Original, fully local stories. A first choice changes the question that follows.
// Each ending has a separate conversation starter, never an invented model reply.
export function episode(id, language) {
  const text = (zh, en) => (language === "zh" ? zh : en);
  const line = (mood, zh, en) => ({ mood, text: text(zh, en) });
  const end = (choice, title, reaction, question) => ({ choice, title, reaction, question });
  const route = (choice, reaction, next, endings) => ({ choice, reaction, next, endings });
  if (id === "sunny")
    return {
      title: text("寄给风的纸飞机", "A postcard for the wind"),
      place: "rooftop",
      opening: [
        line(
          "surprised",
          "哎，接住！……还好，差一点就飞到海里了。你看看机翼上写着什么？",
          "Catch it! Oh, that was close. One more gust and it would’ve sailed out to sea. What’s that on the wing?",
        ),
        line(
          "thinking",
          "“给明天第一个看天的人。”咦，是我去年折的纸飞机！它一直卡在风向标里。",
          "“To the first person who looks up tomorrow.” That’s my writing! This plane’s been stuck in the weather vane for a year.",
        ),
        line(
          "shy",
          "里面还有句话。我有点不敢看……你说，这封信算是寄到了吗？",
          "I wrote something inside too. I’m a little afraid to look. Do you think it reached its address?",
        ),
      ],
      routes: [
        route(
          text("我们就是收信人。拆开看看。", "It reached us. Let’s unfold it."),
          line(
            "surprised",
            "“明年的我，已经敢一个人上屋顶了吗？”嘿，我差点忘了那时候我有多怕高。",
            "“Dear future me, can you climb to the roof on your own yet?” I’d forgotten how scared I was of heights.",
          ),
          line(
            "happy",
            "现在我天天来。要是能给那时候的我回信，第一句该怎么写？",
            "Now I’m up here every day. If we could write back to me a year ago, how would the letter start?",
          ),
          [
            end(
              text("写下你今天看到的海。", "Describe the sea from up here."),
              text("那片蓝", "A patch of blue"),
              line(
                "happy",
                "“你会看到海。蓝得连铅笔都画不出来。”我给信角涂了一小块蓝，让她先看见一点。",
                "“You’ll see the sea. Bluer than any pencil can draw.” I filled in one corner with blue so she can see a little of it now.",
              ),
              text(
                "我们给一年前的你回了信，还画了一小片海。那天你第一次走上屋顶时，看见了什么？",
                "We drew a patch of sea on your letter to your younger self. What did you see the first time you made it up here?",
              ),
            ),
            end(
              text("告诉她，害怕时可以慢慢爬。", "Tell her she can take her time."),
              text("第七级台阶", "The seventh step"),
              line(
                "shy",
                "“在第七级台阶坐一会儿吧。那里能闻到楼下蒸包子的香味。”我当年就在那里坐了好久。",
                "“Sit on the seventh step. You can smell the buns steaming downstairs.” I spent a very long time on that step.",
              ),
              text(
                "给过去的你的信里提到第七级台阶。愿意讲讲那家包子铺吗？",
                "Our letter mentioned the seventh step. What was the bun shop downstairs like?",
              ),
            ),
          ],
        ),
        route(
          text("等一阵好风，让它继续飞。", "Wait for a breeze and send it on."),
          line(
            "thinking",
            "那就不偷看了。风向标刚刚转了半圈……它在替我们挑收信人呢。",
            "No peeking, then. The vane just spun halfway round. I think it’s choosing a reader for us.",
          ),
          line(
            "wink",
            "东边是学校，西边是我家的阳台。机翼往哪边折一点？",
            "The school’s east of us. My balcony’s to the west. Which way should we bend the wing?",
          ),
          [
            end(
              text("往东，飞进放学的人群。", "East, toward the school."),
              text("纸飞机编队", "A whole fleet"),
              line(
                "laugh",
                "快看操场！有人把它捡起来了……又飞回来一架，两架，三架！今天的天气是纸飞机阵雨！",
                "Someone caught it on the playground! Now there’s one coming back. Two. Three! Today’s forecast is a shower of paper planes!",
              ),
              text(
                "操场飞来了一群纸飞机。挑一架吧，你觉得它带了什么消息？",
                "The children sent a fleet of paper planes back to us. Pick one. What do you think it says?",
              ),
            ),
            end(
              text("往西，把它送回家。", "West, back home."),
              text("晾衣绳上的信", "A letter on the line"),
              line(
                "surprised",
                "落在我的黄围巾上了！妈妈拿衣夹把它夹好了。嗯，明天第一个抬头的人会是我。",
                "It landed on my yellow scarf! Mum clipped it to the line. So tomorrow, the first person who looks up will be me.",
              ),
              text(
                "那架纸飞机停在了你的围巾上。如果明早拆开它，你希望读到什么？",
                "Our paper plane landed on your scarf. What do you hope to read when you open it tomorrow?",
              ),
            ),
          ],
        ),
      ],
    };
  if (id === "pip")
    return {
      title: text("没有地址的好消息", "The unaddressed letter"),
      place: "postroom",
      opening: [
        line(
          "thinking",
          "第九封，第十封……咦，第十一封没有地址，只有一个湿漉漉的小圆圈。",
          "Nine, ten… Oh! Letter eleven has no address. Just a little wet circle.",
        ),
        line(
          "surprised",
          "信封上写着：“请送给今天等得最久的那一位。”我等下班已经等了半天，算吗？",
          "“For whoever waited the longest today.” I’ve been waiting all afternoon for the end of my shift. Do I count?",
        ),
        line(
          "wink",
          "开玩笑的！柜台上有一本取信簿，门外还有一串脚印。先查哪边？",
          "Only joking! There’s the collection book on the counter and a trail of prints outside. Where do we start?",
        ),
      ],
      routes: [
        route(
          text("查查取信簿。", "Check the collection book."),
          line(
            "shy",
            "这里每天都有个小圆圈。呀，是我盖的！每次等不到来信，我就给自己盖一个。",
            "One circle every day. Oh! Those are my stamps. I give myself one whenever no letters come for me.",
          ),
          line(
            "thinking",
            "原来圆圈是我的邮戳。那这封信……我们怎么收下才算正式？",
            "That circle is my postmark. If this really is for me, how do we make it official?",
          ),
          [
            end(
              text("请收件人签字。", "Ask the recipient to sign."),
              text("第一张回执", "A first receipt"),
              line(
                "laugh",
                "签好了！这只歪歪的脚印就是我的签名。信里只有四个字：“辛苦啦！”我要把它贴在窗边。",
                "Signed! That wobbly footprint is my signature. It says “Thanks for all the miles.” I’m pinning it by the window.",
              ),
              text(
                "你收到了第一封感谢信。送过的信里，你最记得哪一封？",
                "You got your first thank-you letter. Which delivery do you remember best?",
              ),
            ),
            end(
              text("给明天的你办个转寄。", "Forward it to tomorrow’s Pip."),
              text("明早见", "See you at sunrise"),
              line(
                "happy",
                "我把信放进明天第一格。终于有一天，早上开门就能听见自己的信掉进柜台的声音了。",
                "Into tomorrow’s first slot it goes. For once I’ll open up in the morning and hear a letter of my own drop onto the counter.",
              ),
              text(
                "我们给明天的你转寄了一封信。要不要再给明天的我也写一封？",
                "We forwarded a letter to tomorrow’s Pip. Can we write another to tomorrow’s me?",
              ),
            ),
          ],
        ),
        route(
          text("顺着脚印往外找。", "Follow the prints outside."),
          line(
            "surprised",
            "脚印到信箱就没了……嘘，箱子里有东西在打呼噜！",
            "They stop at the mailbox. Shh… There’s something snoring inside!",
          ),
          line(
            "happy",
            "小海豹抱着一只空信封睡着了。它等了整整一天。我们要怎么把好消息交给它？",
            "A little seal fell asleep hugging an empty envelope. It’s been waiting all day. How shall we deliver the good news?",
          ),
          [
            end(
              text("轻轻摇一下邮铃。", "Ring the little mail bell."),
              text("叮的一声", "A single chime"),
              line(
                "laugh",
                "叮！它醒了！它用鼻尖在回执上盖了个湿圆圈。噢！原来那是收件人的印章。",
                "Ding! It’s awake! It signed with a wet nose. Oh! That little circle was the recipient’s seal all along.",
              ),
              text(
                "小海豹用鼻子签收了信。你的邮局还有哪些特别的印章？",
                "The little seal signed with its nose. What other unusual stamps have you collected?",
              ),
            ),
            end(
              text("把信放在它醒来能看见的地方。", "Leave it where it’ll wake up."),
              text("安静投递", "Silent delivery"),
              line(
                "wink",
                "我把邮铃塞进了毛线帽。今晚的最后一封信，连一个梦都没有吵醒。",
                "I tucked the bell into my woolly hat. The last delivery of the day didn’t wake a single dream.",
              ),
              text(
                "我们没吵醒小海豹。它梦里收到的那封信，你猜写了什么？",
                "We left the seal asleep. What might the letter in its dream say?",
              ),
            ),
          ],
        ),
      ],
    };
  if (id === "ren")
    return {
      title: text("十七页的蕨叶", "The fern on page seventeen"),
      place: "library",
      opening: [
        line(
          "thinking",
          "今晚有人还了一本书。第十七页，夹着半片蕨叶和一张借书条。",
          "A book came back tonight. Half a pressed fern on page seventeen, and a slip of paper.",
        ),
        line(
          "wink",
          "“另半片在不会翻页的书里。”嗯，一道特意留给夜班管理员的谜题。",
          "“The other half is in a book whose pages never turn.” A riddle for the night librarian. How thoughtful.",
        ),
        line(
          "neutral",
          "书桌上有一本石头做的书挡，窗上贴着一张没翻过的旧月历。你押哪一个？",
          "There’s a stone bookend on my desk and an old calendar on the window. Which one would you bet on?",
        ),
      ],
      routes: [
        route(
          text("搬开书挡。", "Lift the stone bookend."),
          line(
            "surprised",
            "你瞧，下面有一片蕨叶的化石。叶脉居然和纸页里那片一模一样。",
            "A fossil fern underneath! The veins match our pressed leaf exactly.",
          ),
          line(
            "thinking",
            "旁边还有一行小字：“请给这本书编目。”书名怎么定？",
            "There’s a note too. “Please catalogue this book.” We’ll need a title.",
          ),
          [
            end(
              text("《一亿年前的春天》", "Spring, a Hundred Million Years Ago"),
              text("最早的馆藏", "The oldest book"),
              line(
                "happy",
                "登记完毕。借阅期限，一亿年。要续借的话，请在下一座山长出来前告诉我。",
                "Filed. Loan period, a hundred million years. For renewals, please ask before the next mountain grows.",
              ),
              text(
                "那本化石书是最古老的馆藏。它的第一页会记着什么？",
                "Our fossil book is the oldest in the library. What’s on its first page?",
              ),
            ),
            end(
              text("《没有翻完的第十七页》", "The Unfinished Seventeenth Page"),
              text("合订本", "Bound together"),
              line(
                "wink",
                "绝妙。我用描图纸拓了另一半叶子。要是把两本书并排放着，这一页总算能读完了。",
                "Excellent. I traced the fossil. Put the two books side by side and at last we can finish reading that page.",
              ),
              text(
                "我们把两片蕨叶合在了一起。借书人下次会给我们留下什么谜题？",
                "We joined the two fern leaves. What riddle might the borrower leave next?",
              ),
            ),
          ],
        ),
        route(
          text("把月历对着灯。", "Hold the calendar up to the lamp."),
          line(
            "surprised",
            "十七号透出一片叶影。找到了！背面写着“每月十七，窗边留座”。",
            "A leaf shadow on the seventeenth. There it is! On the back, “Save a window seat on the seventeenth of every month.”",
          ),
          line(
            "shy",
            "今天正好十七号。闭馆还有十分钟。你想坐那把椅子，还是等一等？",
            "That’s tonight. Ten minutes until closing. Shall we take the seat or wait a little longer?",
          ),
          [
            end(
              text("坐下来读完这一页。", "Sit down and finish the page."),
              text("轮到你了", "Your turn"),
              line(
                "happy",
                "椅背上还有张纸条：“请读出声，让门外的人也能听见。”那好，我来读第一段，你接第二段。",
                "A note on the chair says “Read aloud so people outside can hear.” I’ll take the first paragraph. You have the second.",
              ),
              text(
                "我们坐在十七号的窗边。轮到你读第一段了，故事怎样开头？",
                "We’re at the window on the seventeenth. You’re reading the first paragraph. How does it begin?",
              ),
            ),
            end(
              text("留一盏灯等他。", "Leave the lamp on for them."),
              text("门外的读者", "The reader outside"),
              line(
                "laugh",
                "窗外有动静……一只猫，叼着半片蕨叶。好吧，看来这位读者需要一张矮一点的椅子。",
                "A noise outside… A cat carrying half a fern. Right. It seems our reader needs a shorter chair.",
              ),
              text(
                "窗外那只猫要来办借书证了。你会给它推荐哪本书？",
                "The cat at our window needs a library card. Which book would you recommend?",
              ),
            ),
          ],
        ),
      ],
    };
  if (id === "mugi")
    return {
      title: text("雨停之前的第二杯", "Two cups before the rain stops"),
      place: "teahouse",
      opening: [
        line(
          "happy",
          "来得刚好。山路上最后一班车开走了，雨可还没打算走。",
          "Just in time. The last bus down the mountain has gone. The rain seems in no hurry to follow.",
        ),
        line(
          "thinking",
          "炉子上只剩一壶水。今天想用它泡一杯，能让人想起某个地方的茶。",
          "One pot of water left on the stove. I’d like to brew a tea that reminds us of a place.",
        ),
        line(
          "wink",
          "你先选一种香气。烤热的米，还是刚捣开的橘皮？",
          "Choose the first scent for me. Toasted rice, or a twist of orange peel?",
        ),
      ],
      routes: [
        route(
          text("想闻米粒在锅里爆开的香味。", "Toast the rice until it pops."),
          line(
            "happy",
            "噼啪，噼啪。小时候我趴在灶台边，也听过这样的雨声。",
            "Pop, pop. That’s exactly how the rain sounded by the kitchen stove when I was little.",
          ),
          line(
            "shy",
            "窗外有人在躲雨。我多摆的那只杯子，今天给谁用呢？",
            "Someone’s sheltering under the eaves. Who gets the extra cup today?",
          ),
          [
            end(
              text("请檐下的人进来。", "Invite the traveller inside."),
              text("第三只杯子", "A third cup"),
              line(
                "surprised",
                "是末班车司机！他说路上有雾，回来接你。看来我得再翻出一只杯子了。",
                "It’s the bus driver! He saw the fog and came back for you. I’ll have to find a third cup.",
              ),
              text(
                "司机回来接我，我们一起喝了米茶。他在山路上见过什么有趣的事？",
                "The driver came back for me and we shared toasted rice tea. What stories would he tell about the mountain road?",
              ),
            ),
            end(
              text("我们各一杯，再把壶送出去。", "Pour ours and take the pot outside."),
              text("屋檐下的厨房", "A kitchen under the eaves"),
              line(
                "laugh",
                "他从包里拿了一整摞饭团。原来他也在等人分一半。今晚的厨房搬到屋檐下啦。",
                "A whole stack of rice balls in his bag! He was waiting for someone to share them with too. Tonight our kitchen is under the eaves.",
              ),
              text(
                "雨棚下有米茶和饭团。你会给这份晚餐添一道什么小菜？",
                "We have toasted rice tea and rice balls under the eaves. What small side dish would you add?",
              ),
            ),
          ],
        ),
        route(
          text("把橘皮拧在热气里。", "Twist the peel over the steam."),
          line(
            "surprised",
            "唔，像剥开了一小块太阳。杯沿上还挂着一颗亮晶晶的橘油珠。",
            "Oh, like peeling a little piece of sunshine. There’s a bright bead of orange oil on the rim.",
          ),
          line(
            "thinking",
            "我想把这一杯留下来。你觉得应该把它记进茶谱，还是送给路过的人？",
            "I’d like this cup to last. Should we write it in the recipe book or share it with a passer-by?",
          ),
          [
            end(
              text("记下今天的雨声。", "Write down the sound of the rain."),
              text("会响的茶谱", "A recipe you can hear"),
              line(
                "wink",
                "“橘皮一片，屋瓦上的雨三十滴。”写好了。下次再泡这壶，得挑个下雨天。",
                "“One twist of orange. Thirty raindrops on the roof.” There. We’ll need a rainy day to make it again.",
              ),
              text(
                "我们写下了雨天的茶谱。天晴的时候，你想用什么声音泡茶？",
                "We wrote down a recipe for rain. What sound would you steep in a cup on a sunny day?",
              ),
            ),
            end(
              text("送给下一个上山的人。", "Save it for the next hiker."),
              text("接力的晴天", "Sunshine to go"),
              line(
                "happy",
                "他喝完把一颗橘子放在了柜台上。你看，今天这杯茶有了明天的份。",
                "He finished it and left an orange on the counter. Look, there’s enough sunshine for tomorrow’s tea.",
              ),
              text(
                "有人在柜台上留了一颗橘子。明天我们把这杯茶送给谁？",
                "Someone left an orange on the counter. Who should get tomorrow’s cup of sunshine?",
              ),
            ),
          ],
        ),
      ],
    };
  return null;
}
