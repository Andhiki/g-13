import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { RiNodeTree } from "@remixicon/react";
import { CurriculumCourseId } from "@g13/domain/curricula";
import type { CurriculumId } from "@g13/domain/curricula";
import { createAdminCurriculumCourse } from "@/server/curricula/handler";
import { failureCode } from "@/server/failure-code";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { loadAdminRoute } from "../-client/admin-query";
import { validateCurriculumPageSearch } from "../-client/search-params";
import { useAdminSelection } from "../-client/useAdminSelection";
import { AdminFilterBar } from "../-components/AdminFilterBar";
import { AdminListView } from "../-components/AdminListView";
import { AdminPageHeader } from "../-components/AdminPageHeader";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { curriculumTableColumns, textOnly } from "./-client/curriculum-course";
import type { AdminCurriculumCourse } from "./-client/curriculum-course";
import { adminCurriculumQuery, useCurriculumMutation } from "./-client/queries";
import { CurriculumCourseFormModal } from "./-components/CurriculumCourseFormModal";
import type { CurriculumCourseFormValues } from "./-components/CurriculumCourseFormModal";
import { CurriculumCourseInspector } from "./-components/CurriculumCourseInspector";
import { CurriculumCourseRow } from "./-components/CurriculumCourseRow";

export const Route = createFileRoute("/dashboard/_authenticated/curriculum/")({
  validateSearch: validateCurriculumPageSearch,
  loaderDeps: ({ search }) => ({ edition: search.edition }),
  loader: ({ context, deps }) =>
    loadAdminRoute(
      () => context.queryClient.fetchQuery(adminCurriculumQuery(deps.edition ?? null)),
      {
        onError: (error) => {
          if (failureCode(error) === "NOT_FOUND" && deps.edition) {
            throw redirect({ to: "/dashboard/curriculum", search: {} });
          }
        },
      },
    ),
  pendingComponent: DashboardRoutePending,
  component: AdminCurriculumPage,
});

function matches(course: AdminCurriculumCourse, needle: string) {
  const folded = needle.toLowerCase();
  return [course.code, course.title, course.englishTitle].some((value) =>
    value.toLowerCase().includes(folded),
  );
}

function AdminCurriculumPage() {
  const loaded = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState("");
  const [onlyText, setOnlyText] = useState(false);
  const curriculum = useQuery({
    ...adminCurriculumQuery(loaded.curriculumId),
    initialData: loaded,
  });
  const { curriculumId, editions, courses } = curriculum.data;
  const needle = query.trim();
  const visible = courses.filter(
    (course) => (!needle || matches(course, needle)) && (!onlyText || textOnly(course)),
  );
  const filtered = !!needle || onlyText;
  const textOnlyCount = courses.filter(textOnly).length;
  const selection = useAdminSelection(visible, {
    selectedId: search.course ?? null,
    onSelectId: (id) =>
      void navigate({
        search: (previous) => ({ ...previous, course: CurriculumCourseId.make(id) }),
        replace: true,
      }),
  });

  return (
    <>
      <AdminPageHeader
        title="Curriculum"
        action={<AddCurriculumCourse curriculumId={curriculumId} onCreated={selection.select} />}
      />
      <AdminFilterBar
        ariaLabel="Curriculum editions"
        tabs={editions.map((edition) => ({
          value: edition.id,
          label: edition.edition,
        }))}
        activeTab={curriculumId}
        onTabChange={(edition) => void navigate({ search: { edition } })}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: "Filter courses…",
          ariaLabel: "Filter curriculum courses",
        }}
        detailsToggle={{
          available: !!selection.selected,
          visible: selection.detailsVisible,
          onToggle: selection.toggleDetails,
        }}
      >
        <Button.Root
          size="xxsmall"
          variant={onlyText ? "primary" : "neutral"}
          mode={onlyText ? "lighter" : "stroke"}
          aria-pressed={onlyText}
          onClick={() => setOnlyText((only) => !only)}
        >
          Text only
          <span className="tabular-nums text-text-sub-600">{textOnlyCount}</span>
        </Button.Root>
      </AdminFilterBar>
      <AdminListView
        inspectorTitle="Course details"
        detailsVisible={selection.detailsVisible}
        mobileDetailsOpen={selection.mobileDetailsOpen}
        onMobileDetailsOpenChange={selection.setMobileDetailsOpen}
        details={
          selection.selected && (
            <CurriculumCourseInspector
              key={`${curriculumId}/${selection.selected.id}`}
              curriculumId={curriculumId}
              course={selection.selected}
              courses={courses}
              onSelect={selection.select}
              onDeleted={() =>
                void navigate({
                  search: (previous) => ({ ...previous, course: undefined }),
                  replace: true,
                })
              }
            />
          )
        }
        columns={curriculumTableColumns}
        header={
          <>
            <span>Code</span>
            <span>Course</span>
            <span className="text-right">Semester</span>
            <span className="text-right">SKS</span>
            <span className="text-right">Prerequisites</span>
          </>
        }
        isEmpty={visible.length === 0}
        emptyState={{
          icon: <RiNodeTree />,
          title: filtered ? "No matching courses" : "No courses in this edition",
          description: filtered
            ? "Clear the filters to see every course in this edition."
            : "This edition lists no courses yet.",
          action: filtered ? (
            <Button.Root
              size="small"
              variant="neutral"
              mode="stroke"
              onClick={() => {
                setQuery("");
                setOnlyText(false);
              }}
            >
              Clear filters
            </Button.Root>
          ) : undefined,
        }}
        needle={needle}
      >
        {visible.map((course) => (
          <CurriculumCourseRow
            key={course.id}
            course={course}
            selected={selection.selected?.id === course.id}
            onSelect={() => selection.select(course.id)}
          />
        ))}
      </AdminListView>
    </>
  );
}

/** The header's Add course button and its form; the new course opens once saved. */
function AddCurriculumCourse({
  curriculumId,
  onCreated,
}: {
  curriculumId: CurriculumId;
  onCreated: (id: CurriculumCourseId) => void;
}) {
  const [open, setOpen] = useState(false);
  const create = useCurriculumMutation(
    ({ placement, ...course }: CurriculumCourseFormValues) => {
      if (!placement) throw new Error("A new course needs a placement.");
      return createAdminCurriculumCourse({
        data: { curriculumId, ...course, id: CurriculumCourseId.make(course.id), placement },
      });
    },
    "Could not add the course. Try again.",
    ({ curriculumCourseId }) => {
      setOpen(false);
      onCreated(curriculumCourseId);
    },
  );
  return (
    <>
      <FancyButton.Root
        size="xxsmall"
        onClick={() => {
          create.reset();
          setOpen(true);
        }}
      >
        Add course
      </FancyButton.Root>
      <CurriculumCourseFormModal
        open={open}
        course={null}
        pending={create.isPending}
        error={create.errorMessage}
        onClose={() => setOpen(false)}
        onSubmit={(values) => create.mutate(values)}
      />
    </>
  );
}
