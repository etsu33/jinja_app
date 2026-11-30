// apps/web/src/app/tokushoho/page.tsx
//
// 特定商取引法に基づく表記。
//
// 記載方針:
//   - 販売事業者名は lib/legal/seller.ts の SELLER_NAME だけを読む（本名は事業者本人が入れる）。
//   - 所在地・電話番号は記載しない（請求があれば遅滞なく開示する）。推測して記載しない。
//   - 価格・期間は、月額プラン（lib/billing/monthly.ts）と旅行パス（lib/billing/passes.ts）、利用規約5・6章と一致させる。
//   - 消費税は預かっていない（インボイスの登録なし）ので、「税込」「税抜」とは書かない。表示価格がお支払いの総額。
// 色は既存の Semantic Token のみを使い、新規Tokenは追加しない。

import type { Metadata } from "next";

import { CONTACT_EMAIL, CONTACT_MAILTO_HREF } from "@/lib/contact";
import { SELLER_NAME } from "@/lib/legal/seller";

export const metadata: Metadata = {
  title: "特定商取引法に基づく表記 | KAMI MUSUBI",
  description: "KAMI MUSUBIのPremium（月額プラン・旅行パス）の販売事業者、価格、支払い、提供時期、解約、返品・キャンセルについて記載します。",
};

const UNDISCLOSED = "請求があれば遅滞なく開示します";

type Row = { label: string; content: React.ReactNode };

const ROWS: Row[] = [
  { label: "販売事業者", content: SELLER_NAME },
  { label: "所在地", content: UNDISCLOSED },
  { label: "電話番号", content: UNDISCLOSED },
  {
    label: "連絡先",
    content: (
      <>
        メール：
        <a href={CONTACT_MAILTO_HREF} className="underline underline-offset-2">
          {CONTACT_EMAIL}
        </a>
      </>
    ),
  },
  {
    label: "販売価格",
    content: (
      <ul className="list-disc space-y-1 pl-5">
        <li>月額プラン：780円（1か月ごとの自動更新）</li>
        <li>旅行パス：1日パス 2.99米ドル／7日パス 7.99米ドル／14日パス 11.99米ドル</li>
        <li>表示価格がお支払いの総額です。App Storeでのお申し込みは、App Storeに表示される価格です。</li>
      </ul>
    ),
  },
  {
    label: "価格以外の費用",
    content: (
      <ul className="list-disc space-y-1 pl-5">
        <li>インターネットの通信料はお客様のご負担となります。</li>
        <li>旅行パス（米ドル）は、カード会社の為替レート・手数料により、円でのご請求額が変わることがあります。</li>
      </ul>
    ),
  },
  { label: "支払い方法", content: "クレジットカード（App Storeでのお申し込みは、Appleの定める方法）" },
  {
    label: "支払いの時期",
    content: (
      <ul className="list-disc space-y-1 pl-5">
        <li>月額プラン：お申し込みの時、その後は毎月の更新日</li>
        <li>旅行パス：購入の手続きの完了時</li>
      </ul>
    ),
  },
  { label: "提供の時期", content: "お支払いの完了後、すぐにご利用いただけます。" },
  {
    label: "契約期間・自動更新",
    content: (
      <ul className="list-disc space-y-1 pl-5">
        <li>月額プランは、お申し込みの日から1か月ごとに自動で更新します。</li>
        <li>旅行パスは、自動更新しません。</li>
      </ul>
    ),
  },
  {
    label: "解約の方法",
    content: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          月額プランは、Webでお申し込みの場合は「プラン状況」の画面から、App Storeでお申し込みの場合はiPhoneの「設定」の「サブスクリプション」から、いつでも解約できます。
        </li>
        <li>解約しても、その時点の契約期間の終わりまでご利用いただけます。次の更新日から課金されません。</li>
        <li>旅行パスは自動更新しないため、解約の手続きはありません。</li>
      </ul>
    ),
  },
  {
    label: "旅行パスの有効期限",
    content: (
      <ul className="list-disc space-y-1 pl-5">
        <li>購入した時点から、1日パスは24時間、7日パスは7日間、14日パスは14日間です。</li>
        <li>有効期限が残っているうちに追加で購入した場合は、残りの有効期限にそのパスの日数を足します。</li>
      </ul>
    ),
  },
  {
    label: "返品・キャンセル",
    content: (
      <ul className="list-disc space-y-1 pl-5">
        <li>デジタルのサービスの性質上、お支払い後の返品・返金は、原則としてお受けしません。</li>
        <li>月額プランを期間の途中で解約しても、日割りによる返金は行いません。</li>
        <li>
          ただし、決済が重複した場合、および本サービスの不具合によりPremiumを利用できなかった場合は、お問い合わせのうえ返金します。
        </li>
        <li>旅行パスを返金した場合は、そのパスの日数分、有効期限を短くします。</li>
        <li>App Storeでの購入の返金は、Appleの定めによります。</li>
      </ul>
    ),
  },
  {
    label: "動作環境",
    content:
      "最新版の Google Chrome、Microsoft Edge、Mozilla Firefox、Safari（iPhone・iPad を含む）。目安として Chrome／Edge／Firefox 111 以降、Safari 16.4 以降。",
  },
];

export default function TokushohoPage() {
  return (
    <article className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-xl font-semibold text-[var(--kt-color-text-primary)]">特定商取引法に基づく表記</h1>
      <dl className="mt-6 divide-y divide-[var(--kt-color-border-default)] border-y border-[var(--kt-color-border-default)] text-sm leading-6">
        {ROWS.map((row) => (
          <div key={row.label} className="py-3 sm:grid sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="font-semibold text-[var(--kt-color-text-primary)]">{row.label}</dt>
            <dd className="mt-1 text-[var(--kt-color-text-secondary)] sm:mt-0">{row.content}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
