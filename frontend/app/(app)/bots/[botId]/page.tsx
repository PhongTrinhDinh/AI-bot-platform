import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BotChat } from "@/components/bot-chat";
import { bots } from "@/lib/mock";

export function generateStaticParams() {
  return bots.map((b) => ({ botId: b.id }));
}

// params is URL data: read it inside Suspense so every bot link shares one prefetched shell (Next 16.3+ instant navigation).
export default function BotPage({ params }: PageProps<"/bots/[botId]">) {
  return (
    <Suspense>
      <BotFromParams params={params} />
    </Suspense>
  );
}

async function BotFromParams({ params }: { params: PageProps<"/bots/[botId]">["params"] }) {
  const { botId } = await params;
  const bot = bots.find((b) => b.id === botId);
  if (!bot) notFound();
  return <BotChat bot={bot} />;
}
