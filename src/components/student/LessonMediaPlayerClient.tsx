"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import type {
  CourseLessonDocument,
  DigitalCourseDocument,
  StudentLessonProgressDocument,
} from "@/lib/db/lms-models";
import type {
  AssessmentDocument,
  AssessmentSubmissionDocument,
} from "@/lib/db/assessment-models";
import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  LoadingState,
  Select,
  useNotifications,
} from "@/components/ui";

interface LessonPlayerPayload {
  course: DigitalCourseDocument;
  lesson: Omit<CourseLessonDocument, "videoStorageKey" | "audioStorageKey">;
  media: {
    video: { hasMedia: boolean; configured: boolean; signedUrl: string | null; expiresInSeconds: number };
    audio: { hasMedia: boolean; configured: boolean; signedUrl: string | null; expiresInSeconds: number };
  };
  navigation: { prevLessonId: string | null; nextLessonId: string | null };
  progress: StudentLessonProgressDocument | null;
  linkedAssessment: AssessmentDocument | null;
  studentSubmission: AssessmentSubmissionDocument | null;
  publishedResult: {
    rawScore: number;
    maxScore: number;
    percentageScore: number;
    performanceLabel: string;
    publicFeedback: string;
  } | null;
}

export function LessonMediaPlayerClient({
  courseId,
  lessonId,
}: {
  courseId: string;
  lessonId: string;
}) {
  const { notify } = useNotifications();
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const [data, setData] = React.useState<LessonPlayerPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = React.useState("1");
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/student/learning/${courseId}/lessons/${lessonId}`
      );
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Access denied or lesson unavailable");
      setData(body);

      // Record lesson opened (does NOT mark lesson completed)
      await fetch(`/api/student/learning/${courseId}/lessons/${lessonId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "open" }),
      }).catch(() => undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load lesson");
    } finally {
      setLoading(false);
    }
  }, [courseId, lessonId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const applyRate = (rateStr: string) => {
    setPlaybackRate(rateStr);
    const rate = Number(rateStr);
    if (videoRef.current) videoRef.current.playbackRate = rate;
    if (audioRef.current) audioRef.current.playbackRate = rate;
  };

  const savePlaybackPosition = async (seconds: number) => {
    await fetch(`/api/student/learning/${courseId}/lessons/${lessonId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_playback",
        playbackPositionSeconds: Math.floor(seconds),
      }),
    }).catch(() => undefined);
  };

  const markComplete = async () => {
    setSaving(true);
    try {
      const res = await fetch(
        `/api/student/learning/${courseId}/lessons/${lessonId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete",
            completionMethod: "student_confirm",
          }),
        }
      );
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not mark complete");
      setData((prev) =>
        prev ? { ...prev, progress: body.lessonProgress } : prev
      );
      notify({
        title: "Lesson completed",
        message: `Course progress updated to ${body.courseProgress.completionPercentage}%.`,
        tone: "success",
      });
    } catch (e) {
      notify({
        title: "Update failed",
        message: e instanceof Error ? e.message : "Could not complete lesson",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading digital classroom lesson..." />;
  if (error || !data) {
    return (
      <ErrorState
        title="Lesson unavailable"
        description={error ?? "Unable to load lesson"}
        onRetry={load}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/student/learning"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-gray hover:text-charcoal"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Virtual Campus
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant={data.progress?.completed ? "success" : "default"}>
            {data.progress?.completed ? "Completed" : "In Progress"}
          </Badge>
          {!data.progress?.completed && (
            <Button size="sm" onClick={markComplete} disabled={saving}>
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              {saving ? "Saving..." : "Confirm Lesson Completion"}
            </Button>
          )}
        </div>
      </div>

      <Card>
        <p className="text-xs uppercase tracking-wider text-gold-700">
          {data.course.title.en || data.course.title.es}
        </p>
        <h2 className="mt-1 font-serif text-2xl text-charcoal">{data.lesson.title}</h2>
        <p className="mt-1 text-sm text-neutral-gray">
          {data.lesson.lessonType.replace(/_/g, " ")} · Est.{" "}
          {data.lesson.estimatedDurationMinutes} min ·{" "}
          {data.lesson.requiredForCompletion ? "Required lesson" : "Optional enrichment"}
        </p>
      </Card>

      {/* Video / Audio Player via server-signed Backblaze B2 URLs */}
      {(data.media.video.hasMedia || data.media.audio.hasMedia) && (
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-base text-charcoal">Media Lesson Player</h3>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-neutral-gray">Playback Speed:</span>
              <Select
                value={playbackRate}
                onChange={(e) => applyRate(e.target.value)}
                options={[
                  { value: "0.75", label: "0.75×" },
                  { value: "1", label: "1.0×" },
                  { value: "1.25", label: "1.25×" },
                  { value: "1.5", label: "1.5×" },
                ]}
                className="w-24"
              />
            </div>
          </div>

          {data.media.video.hasMedia &&
            (data.media.video.signedUrl ? (
              <video
                ref={videoRef}
                controls
                className="w-full rounded bg-deep-black"
                src={data.media.video.signedUrl}
                onLoadedMetadata={() => {
                  if (videoRef.current && data.progress?.playbackPositionSeconds) {
                    videoRef.current.currentTime =
                      data.progress.playbackPositionSeconds;
                  }
                }}
                onPause={(e) => savePlaybackPosition(e.currentTarget.currentTime)}
              />
            ) : (
              <Alert variant="warning" title="Private B2 Video Delivery Pending">
                This lesson references a private video asset, but signed Backblaze B2 delivery is not currently configured in this environment.
              </Alert>
            ))}

          {data.media.audio.hasMedia &&
            (data.media.audio.signedUrl ? (
              <audio
                ref={audioRef}
                controls
                className="mt-3 w-full"
                src={data.media.audio.signedUrl}
                onPause={(e) => savePlaybackPosition(e.currentTarget.currentTime)}
              />
            ) : (
              <Alert variant="warning" title="Private B2 Audio Delivery Pending">
                This lesson references a private audio asset, but signed Backblaze B2 delivery is not currently configured.
              </Alert>
            ))}
        </Card>
      )}

      {data.lesson.textContent && (
        <Card>
          <h3 className="mb-2 font-serif text-lg text-charcoal">Lesson Content</h3>
          <p className="text-sm text-charcoal whitespace-pre-line">
            {data.lesson.textContent}
          </p>
        </Card>
      )}

      {data.linkedAssessment && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-gold-700">
                Linked Learning Activity / Assessment
              </p>
              <h3 className="mt-1 font-serif text-lg text-charcoal">
                {data.linkedAssessment.title}
              </h3>
              <p className="text-xs text-neutral-gray">
                Due: {data.linkedAssessment.submissionDeadline ?? data.linkedAssessment.assessmentDate}
              </p>
            </div>
            <Link href={`/student/assessments/${data.linkedAssessment.id}`}>
              <Button size="sm">Open Activity & Submit</Button>
            </Link>
          </div>
          {data.publishedResult && (
            <div className="mt-3 rounded border border-border-gray bg-warm-ivory/60 p-3 text-sm">
              Published Grade: <strong>{data.publishedResult.percentageScore}%</strong> (
              {data.publishedResult.performanceLabel})
              {data.publishedResult.publicFeedback && (
                <p className="mt-1 text-xs text-neutral-gray">
                  Feedback: {data.publishedResult.publicFeedback}
                </p>
              )}
            </div>
          )}
        </Card>
      )}

      <div className="flex items-center justify-between border-t border-border-gray pt-4">
        {data.navigation.prevLessonId ? (
          <Link
            href={`/student/learning/${courseId}/lessons/${data.navigation.prevLessonId}`}
          >
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Previous Lesson
            </Button>
          </Link>
        ) : (
          <span />
        )}
        {data.navigation.nextLessonId && (
          <Link
            href={`/student/learning/${courseId}/lessons/${data.navigation.nextLessonId}`}
          >
            <Button size="sm">
              Next Lesson
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}
