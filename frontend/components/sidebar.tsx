"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui";
import { BotIcon, InboxIcon, PlusIcon, SearchIcon, SlidersIcon } from "@/components/icons";
import { bots, currentUser, inboxItems } from "@/lib/mock";

const waitingDot = <span className="size-[7px] flex-none rounded-full bg-orange-600" />;

export function Sidebar() {
  const path = usePathname();
  const inboxWaiting = inboxItems.some((i) => i.status === "approval");

  return (
    <nav aria-label="Bots and places" className="flex min-w-60 flex-[0_1_280px] flex-col gap-3.5 border-r border-gray-200 bg-sidebar px-3 py-4">
      <div className="flex items-center justify-between gap-2 px-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-7 flex-none items-center justify-center rounded-lg bg-brand text-white">
            <BotIcon size={16} />
          </span>
          <span className="truncate text-sm font-semibold">{currentUser.workspace}</span>
        </div>
        <Link href="/bots/new" aria-label="New bot" className="flex size-8 flex-none items-center justify-center rounded-lg text-gray-700 hover:bg-gray-200">
          <PlusIcon />
        </Link>
      </div>

      <label className="flex h-9 items-center gap-2 rounded-[10px] bg-[#eceef1] px-2.5 text-sm text-gray-500">
        <SearchIcon size={16} />
        <input type="search" placeholder="Search" aria-label="Search bots and chats" className="min-w-0 flex-1 bg-transparent outline-none" />
      </label>

      <div className="flex flex-col gap-0.5">
        <p className="mb-1 px-2 text-[13px] text-gray-500">Bots</p>
        {bots.map((b) => {
          const href = `/bots/${b.id}`;
          const active = path === href;
          return (
            <Link
              key={b.id}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-xl p-2 ${active ? "bg-[#e4e7ec]" : "hover:bg-gray-200/60"}`}
            >
              <Avatar initials={b.initials} />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-1.5">
                  <span className="text-sm font-medium">{b.name}</span>
                  <span className="text-xs text-gray-500">{b.lastTime}</span>
                </span>
                <span className="flex items-center gap-1.5 truncate text-[13px] text-gray-600">
                  {b.waiting && waitingDot}
                  {b.lastLine}
                </span>
              </span>
            </Link>
          );
        })}
        <Link
          href="/bots/new"
          aria-current={path === "/bots/new" ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-xl p-2 ${path === "/bots/new" ? "bg-[#e4e7ec]" : "hover:bg-gray-200/60"}`}
        >
          <Avatar initials="NB" muted />
          <span className="min-w-0 flex-1">
            <span className="flex justify-between gap-1.5">
              <span className="text-sm font-medium">New bot</span>
              <span className="text-xs text-gray-500">Draft</span>
            </span>
            <span className="block truncate text-[13px] text-gray-600">Setup not finished</span>
          </span>
        </Link>
      </div>

      <div className="flex flex-col gap-0.5">
        <p className="mb-1 px-2 text-[13px] text-gray-500">Places</p>
        <PlaceLink href="/inbox" path={path} icon={<InboxIcon />} label="Inbox" dot={inboxWaiting} />
        <PlaceLink href="/settings" path={path} icon={<SlidersIcon />} label="Settings" />
      </div>

      <div className="mt-auto flex items-center justify-between rounded-[10px] p-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-[30px] items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-blue-900">
            {currentUser.initials}
          </span>
          <span className="text-sm">{currentUser.username}</span>
        </div>
        <Link href="/login" className="text-[13px] text-gray-600 underline hover:text-gray-900">
          Log out
        </Link>
      </div>
    </nav>
  );
}

function PlaceLink({ href, path, icon, label, dot }: { href: string; path: string; icon: React.ReactNode; label: string; dot?: boolean }) {
  const active = path === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-sm ${active ? "bg-[#e4e7ec]" : "hover:bg-gray-200/60"}`}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {dot && <span className="size-[7px] rounded-full bg-orange-600" aria-label="Has items waiting" />}
    </Link>
  );
}
