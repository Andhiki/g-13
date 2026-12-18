import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { RiNodeTree } from "@remixicon/react";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { createAdminCurriculumCourse } from "@/server/curricula/handler";
import { failureCode } from "@/server/http-failure";
import { validateCurriculumPageSearch } from "@/server/curricula/schemas";
import { AdminSearchHighlightScope } from "../-client/search-highlight";
import { AdminFilterBar, AdminSearchInput } from "../-components/AdminFilterBar";
import { AdminInspectorLayout, desktopInspectorQuery } from "../-components/AdminInspector";
import { useAdminLayout } from "../-components/AdminLayoutContext";
import { AdminPageHeader, DetailsToggleButton } from "../-components/AdminPageHeader";
import { AdminTableHeader } from "../-components/AdminTable";
import { DashboardEmptyState } from "../-components/DashboardEmptyState";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { adminCurriculumQuery, curriculumEditInvalidation } from "./-client/queries";
import { curriculumEditError } from "./-client/curriculum-edit-error";
import { CurriculumCourseFormModal } from "./-components/CurriculumCourseFormModal";
import type { CurriculumCourseFormValues } from "./-components/CurriculumCourseFormModal";
import { CurriculumCourseInspector } from "./-components/CurriculumCourseInspector";
import { curriculumTableColumns, textOnly } from "./-client/curriculum-course";
import type { AdminCurriculumCourse } from "./-client/curriculum-course";
import { CurriculumCourseRow } from "./-components/CurriculumCourseRow";

export const Route = createFileRoute("/dashboard/_authenticated/curriculum/")({
  validateSearch: validateCurriculumPageSearch,
  loaderDeps: ({ search }) => ({ edition: search.edition }),
  loader: async ({ context, deps }) => {
    try {
      return await context.queryClient.fetchQuery(
        adminCurriculumQuery(deps.edition ? CurriculumId.make(deps.edition) : null),
      );
    } catch (error) {
      if (failureCode(error) === "UNAUTHENTICATED" || failureCode(error) === "FORBIDDEN") {
        throw redirect({ to: "/dashboard/login" });
      }
      if (failureCode(error) === "NOT_FOUND" && deps.edition) {
        throw redirect({ to: "/dashboard/curriculum", search: {} });
      }
      throw error;
    }
  },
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
  const { detailsOpen, setDetailsOpen } = useAdminLayout();
  const [query, setQuery] = useState("");
  const [onlyText, setOnlyText] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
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
  const selected = visible.find((course) => course.id === search.course) ?? visible[0];
  const detailsVisible = detailsOpen && !!selected;

  const select = (id: CurriculumCourseId) => {
    void navigate({ search: (previous) => ({ ...previous, course: id }), replace: true });
    setDetailsOpen(true);
    setMobileDetailsOpen(!window.matchMedia(desktopInspectorQuery).matches);
  };

  return (
    <>
      <AdminPageHeader
        title="Curriculum"
        action={<AddCurriculumCourse curriculumId={curriculumId} onCreated={select} />}
      />
      <AdminFilterBar
        ariaLabel="Curriculum editions"
        tabs={editions.map((edition) => ({
          value: edition.id,
          label: edition.edition,
        }))}
        activeTab={curriculumId}
        onTabChange={(edition) => void navigate({ search: { edition } })}
      >
        <div className="flex w-full items-center gap-2 sm:w-auto">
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
          <AdminSearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter courses…"
            ariaLabel="Filter curriculum courses"
          />
          <DetailsToggleButton
            available={!!selected}
            visible={detailsVisible}
            onToggle={() => setDetailsOpen((open) => !open)}
          />
        </div>
      </AdminFilterBar>
      <AdminInspectorLayout
        title="Course details"
        desktopOpen={detailsVisible}
        mobileOpen={mobileDetailsOpen}
        onMobileOpenChange={setMobileDetailsOpen}
        details={
          selected && (
            <CurriculumCourseInspector
              key={`${curriculumId}/${selected.id}`}
              curriculumId={curriculumId}
              course={selected}
              courses={courses}
              onSelect={select}
              onDeleted={() =>
                void navigate({
                  search: (previous) => ({ ...previous, course: undefined }),
                  replace: true,
                })
              }
            />
          )
        }
      >
        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg-white-0 ${visible.length === 0 ? "flex flex-col" : ""}`}
        >
          <CurriculumTable
            courses={visible}
            selectedId={selected?.id}
            needle={needle}
            filtered={filtered}
            onClearFilters={() => {
              setQuery("");
              setOnlyText(false);
            }}
            onSelect={select}
          />
        </div>
      </AdminInspectorLayout>
    </>
  );
}

function CurriculumTable({
  courses,
  selectedId,
  needle,
  filtered,
  onClearFilters,
  onSelect,
}: {
  courses: readonly AdminCurriculumCourse[];
  selectedId: CurriculumCourseId | undefined;
  needle: string;
  filtered: boolean;
  onClearFilters: () => void;
  onSelect: (id: CurriculumCourseId) => void;
}) {
  return (
    <>
      <AdminTableHeader
        className={`hidden lg:sticky lg:top-0 lg:z-10 lg:grid ${curriculumTableColumns}`}
      >
        <span>Code</span>
        <span>Course</span>
        <span className="text-right">Semester</span>
        <span className="text-right">SKS</span>
        <span className="text-right">Prerequisites</span>
      </AdminTableHeader>
      {courses.length === 0 && (
        <DashboardEmptyState
          icon={<RiNodeTree />}
          title={filtered ? "No matching courses" : "No courses in this edition"}
          description={
            filtered
              ? "Clear the filters to see every course in this edition."
              : "This edition lists no courses yet."
          }
          action={
            filtered ? (
              <Button.Root size="small" variant="neutral" mode="stroke" onClick={onClearFilters}>
                Clear filters
              </Button.Root>
            ) : undefined
          }
        />
      )}
      <AdminSearchHighlightScope needle={needle}>
        {courses.map((course) => (
          <CurriculumCourseRow
            key={course.id}
            course={course}
            selected={selectedId === course.id}
            onSelect={() => onSelect(course.id)}
          />
        ))}
      </AdminSearchHighlightScope>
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
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const create = useMutation({
    mutationFn: ({ placement, ...course }: CurriculumCourseFormValues) => {
      if (!placement) throw new Error("A new course needs a placement.");
      return createAdminCurriculumCourse({
        data: { curriculumId, ...course, id: CurriculumCourseId.make(course.id), placement },
      });
    },
    onSuccess: async ({ curriculumCourseId }) => {
      await queryClient.invalidateQueries(curriculumEditInvalidation);
      setOpen(false);
      onCreated(curriculumCourseId);
    },
  });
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
        error={
          create.isError
            ? curriculumEditError(create.error, "Could not add the course. Try again.")
            : undefined
        }
        onClose={() => setOpen(false)}
        onSubmit={(values) => create.mutate(values)}
      />
    </>
  );
}
