import { requireAdminPage } from "@/lib/auth";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";
import { getSetting } from "@/lib/data";
import { makeSuggestions, remindersGroups, type ReminderRow } from "@/lib/reminders";
import { Card, Empty, PageHead } from "@/components/admin/ui";
import { AddReminder, ReminderList, ReminderNoteHint, ReminderSettingsForm, type ReminderView } from "@/components/admin/Reminders";

const view = (r: ReminderRow): ReminderView => ({ ...r, doneAt: r.doneAt?.toISOString() ?? null });

export default async function RemindersPage() {
  await requireAdminPage();
  const t = makeT(await getAdminLang());
  await makeSuggestions(); // suggestions appear even before the daily job runs
  const [g, cfg] = await Promise.all([remindersGroups(), getSetting("reminders")]);
  const section = (title: string, rows: ReminderRow[], testid: string, empty?: string) =>
    rows.length === 0 && !empty ? null : (
      <Card title={`${t(title)} · ${rows.length}`} className="mb-6">
        {rows.length === 0 ? <Empty text={empty!} /> : <ReminderList rows={rows.map(view)} today={g.today} testid={testid} />}
      </Card>
    );
  return (
    <>
      <PageHead title="Follow-up reminders" sub="Don't forget to follow up with a lead or a client. Reminders are for you only: nothing is sent to the client automatically." />
      <Card title="Add a reminder" className="mb-6">
        <AddReminder defaultDate={g.soon} />
        <p className="text-[13px] text-[var(--muted)] mt-2">{t("To link a reminder to a request or a quote, add it from that page.")}</p>
        <ReminderNoteHint />
      </Card>
      {section("Overdue", g.overdue, "overdue")}
      {section("Today", g.due, "today", "Nothing to do today.")}
      {section("Upcoming", g.upcoming, "upcoming")}
      {section("Done (last 30 days)", g.done, "done")}
      <Card title="Reminder settings"><ReminderSettingsForm initial={cfg} /></Card>
    </>
  );
}
