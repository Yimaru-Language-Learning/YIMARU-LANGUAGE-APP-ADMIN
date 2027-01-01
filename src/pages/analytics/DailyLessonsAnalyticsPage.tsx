import { useEffect, useState } from "react";
import {
  getDailyLessonAnalytics,
  getDailyLessonLearners,
  type DailyLessonAnalytics,
  type DailyLessonLearnersResponse,
} from "../../api/dailyLessons.api";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";

const LEARNERS_PAGE_SIZE = 25;

const STAGE_LABELS: Record<string, string> = {
  intro: "Intro",
  learn: "Learn",
  practice: "Practice",
  match: "Match (Game)",
  fix: "Fix the mistake",
  chat: "Finish the chat",
  talk: "Talk",
};

const QUESTION_TYPE_LABELS: Record<string, string> = {
  listen: "Listen",
  meaning: "Meaning",
  gap: "Fill in the blank",
  build: "Build the sentence",
  reply: "Reply",
  match: "Match (Game)",
  fix: "Fix the mistake",
  chat: "Finish the chat",
};

export function DailyLessonsAnalyticsPage() {
  const [data, setData] = useState<DailyLessonAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [learners, setLearners] = useState<DailyLessonLearnersResponse | null>(null);
  const [learnersLoading, setLearnersLoading] = useState(true);
  const [learnersError, setLearnersError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getDailyLessonAnalytics()
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load daily lesson analytics",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLearnersLoading(true);
    getDailyLessonLearners({
      search: searchQuery || undefined,
      page,
      limit: LEARNERS_PAGE_SIZE,
    })
      .then((res) => {
        if (!cancelled) {
          setLearners(res);
          setLearnersError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLearnersError(
            err instanceof Error
              ? err.message
              : "Failed to load daily lesson learners",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLearnersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery, page]);

  if (loading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Loading daily lesson analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 text-sm text-red-600">
        {error ?? "No analytics data available."}
      </div>
    );
  }

  const {
    started_vs_finished: svf,
    return_rate: rr,
    talk_completion: tc,
    time_spent: ts,
    replays: rp,
  } = data;
  const maxDropOff = Math.max(
    1,
    ...(data.drop_off_by_stage ?? []).map((s) => s.drop_off_count),
  );

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Daily Lesson Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Last 30 days engagement, drop-off, retention, and first-try accuracy.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Daily Active Learners (Today)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.daily_active_learners}
            </div>
            <p className="text-xs text-muted-foreground">
              Finished a lesson today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Started vs Finished
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {svf.finished_count} / {svf.started_count}
            </div>
            <p className="text-xs text-muted-foreground">
              {svf.completion_rate.toFixed(1)}% completion rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Next-Day Return (D1)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {rr.d1_percent.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {rr.d1_returned} of {rr.d1_eligible} returned
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              7-Day Return (D7)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {rr.d7_percent.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {rr.d7_returned} of {rr.d7_eligible} returned
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Talk Completion, Time Spent, and Replays */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Talk Completion (Self-Reported)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {tc.session_completion_rate.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {tc.talk_completed_sessions} of {tc.talk_started_sessions}{" "}
              sessions confirmed all lines ({tc.lines_confirmed}/
              {tc.lines_total} lines, {tc.lines_completion_rate.toFixed(1)}%)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg Time per Lesson
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {ts.avg_minutes.toFixed(1)} min
            </div>
            <p className="text-xs text-muted-foreground">
              Median {ts.median_minutes.toFixed(1)} min ({ts.sessions_counted}{" "}
              lessons, ≤60 min)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Replays &amp; Earlier Days
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{rp.total_replays}</div>
            <p className="text-xs text-muted-foreground">
              {rp.same_day_replays} same-day · {rp.earlier_day_replays} earlier
              days · {rp.unique_replayers} learners (
              {rp.replay_share_percent.toFixed(1)}% of sessions)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Drop-off + Difficulty by Type */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Drop-off Point</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data.drop_off_by_stage ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No drop-offs yet.</p>
            ) : (
              data.drop_off_by_stage.map((stage) => (
                <div key={stage.last_stage} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">
                      {STAGE_LABELS[stage.last_stage] ?? stage.last_stage}
                    </span>
                    <span className="text-muted-foreground">
                      {stage.drop_off_count}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{
                        width: `${(stage.drop_off_count / maxDropOff) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Difficulty by Question Type (1st Try)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(data.difficulty_by_type ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No question attempts yet.
              </p>
            ) : (
              <div className="space-y-2">
                {data.difficulty_by_type.map((row) => (
                  <div
                    key={row.question_type}
                    className="flex items-center justify-between border-b pb-2 text-sm last:border-0"
                  >
                    <span className="font-medium">
                      {QUESTION_TYPE_LABELS[row.question_type] ?? row.question_type}
                    </span>
                    <span className="text-muted-foreground">
                      {row.correct_attempts}/{row.total_attempts} (
                      {row.accuracy_percent.toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Difficulty by Day */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Difficulty by Day (1st Try Accuracy)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(data.difficulty_by_day ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No question attempts yet.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {data.difficulty_by_day.map((row) => (
                <div
                  key={row.day_number}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm"
                >
                  <span className="font-medium">Day {row.day_number}</span>
                  <span className="text-muted-foreground">
                    {row.accuracy_percent.toFixed(1)}% ({row.total_attempts})
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hardest Content */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Hardest Content (Most Missed)
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Top questions and phrases learners miss most on their first try.
          </p>
        </CardHeader>
        <CardContent>
          {(data.hardest_content ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No missed items recorded yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Phrase / Question</TableHead>
                  <TableHead>Day</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Missed</TableHead>
                  <TableHead>Miss Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.hardest_content.map((item, idx) => (
                  <TableRow
                    key={`${item.day_number}-${item.question_type}-${idx}`}
                  >
                    <TableCell className="font-medium">
                      {item.item_text}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      Day {item.day_number}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {QUESTION_TYPE_LABELS[item.question_type] ??
                        item.question_type}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.wrong_attempts} / {item.total_attempts}
                    </TableCell>
                    <TableCell className="font-medium">
                      {item.miss_rate_percent.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Learner List */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Learners</CardTitle>
            <p className="text-xs text-muted-foreground">
              Each learner with their current day and last lesson date.
            </p>
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearchQuery(searchInput.trim());
            }}
          >
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, or phone"
              className="h-9 w-64"
            />
            <Button type="submit" size="sm" variant="outline">
              Search
            </Button>
            {searchQuery && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearchInput("");
                  setSearchQuery("");
                  setPage(1);
                }}
              >
                Clear
              </Button>
            )}
          </form>
        </CardHeader>
        <CardContent className="space-y-4">
          {learnersLoading ? (
            <p className="text-sm text-muted-foreground">Loading learners...</p>
          ) : learnersError ? (
            <p className="text-sm text-red-600">{learnersError}</p>
          ) : !learners || learners.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No learners found.</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Learner</TableHead>
                    <TableHead>Current Day</TableHead>
                    <TableHead>Last Lesson Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {learners.items.map((learner) => (
                    <TableRow key={learner.user_id}>
                      <TableCell>
                        <div className="font-medium">{learner.full_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {learner.email ?? learner.phone_number ?? `User #${learner.user_id}`}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">Day {learner.current_day}</div>
                        <div className="text-xs text-muted-foreground">
                          Last finished: Day {learner.last_day}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {learner.last_done_date ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Page {learners.page} of{" "}
                  {Math.max(1, Math.ceil(learners.total / learners.limit))} (
                  {learners.total} learners)
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page * learners.limit >= learners.total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
