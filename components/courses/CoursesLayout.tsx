import Downloads from "../resources/Downloads";
import SubmissionForm from "@/components/common/SubmissionForm";
import Link from "next/link";
import HeroSlider from "../resources/HeroSlider";

const courseLinks = [
    { name: "GNM Nursing", href: "/courses/gnm" },
    { name: "B.Sc Nursing", href: "/courses/bsc" },
    { name: "B.Pharm", href: "/courses/bpharma" },
    { name: "D.Pharm", href: "/courses/dpharma" },
];

export default function CoursesLayout({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <div className="bg-gray-50 min-h-screen">

            {/* 🔥 BREADCRUMB */}
            <div className="max-w-7xl mx-auto px-6 pt-8">
                <div className="bg-white border border-gray-100 rounded-xl px-5 py-3 shadow-sm inline-flex max-w-full flex-wrap items-center gap-2">

                    <Link
                        href="/"
                        className="text-sm text-gray-500 hover:text-primary transition font-medium"
                    >
                        Home
                    </Link>

                    <span className="text-gray-300">›</span>

                    <span className="text-sm text-gray-500 font-medium">
                        Programmes
                    </span>

                    <span className="text-gray-300">›</span>

                    <span className="text-sm text-primary font-semibold">
                        {title}
                    </span>

                </div>
            </div>

            {/* 🔥 MAIN LAYOUT */}
            <div className="max-w-7xl mx-auto flex flex-col-reverse lg:flex-row gap-6 xl:gap-10 py-5 lg:py-10 px-3 sm:px-6">

                {/* SIDEBAR */}
                <div className="w-full lg:w-[250px] xl:w-[300px] lg:shrink-0 flex flex-col gap-6">

                    {/* 🔥 PROGRAMMES LIST */}
                    <div className="bg-primary text-white rounded-2xl p-6 shadow-md">

                        <h2 className="text-lg font-semibold mb-5 tracking-wide">
                            Programmes
                        </h2>

                        <div className="flex flex-col gap-2">
                            {courseLinks.map((item) => (
                                <Link
                                    key={item.name}
                                    href={item.href}
                                    className="text-sm px-3 py-2 rounded-md hover:bg-white/10 transition-all duration-200"
                                >
                                    {item.name}
                                </Link>
                            ))}
                        </div>

                    </div>

                    <div className="rounded-2xl overflow-hidden shadow-md">
                        <HeroSlider />
                    </div>

                    {/* 🔥 QUICK DOWNLOADS */}
                    <div className="bg-[#4FC3F7]  rounded-xl p-5 shadow-sm border border-gray-100">

                        <h3 className="text-lg font-semibold mb-4">
                            Quick <span className="text-primary">Downloads</span>
                        </h3>

                        <Downloads/>
                    </div>

                    {/* 🔥 APPLY FORM */}

                    <div className="bg-gradient-to-br from-primary to-primary/90 rounded-2xl p-6 text-white shadow-lg">

                        <h3 className="text-xl font-semibold mb-1">
                            Apply Now
                        </h3>

                        <p className="text-xs text-white/80 mb-5">
                            Start your journey with Teesta Group of Institutions
                        </p>

                        <SubmissionForm kind="inquiry" course={title==="Courses"?undefined:title} />

                    </div>

                </div>
                {/* CONTENT */}
                <div className="min-w-0 w-full lg:flex-1 break-words bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 xl:p-10">

                    <h1 className="text-2xl md:text-3xl font-bold text-primary mb-8">
                        {title}
                    </h1>

                    <div className="text-gray-600 leading-relaxed text-[15px]">
                        {children}
                    </div>

                </div>

            </div>

        </div>
    );
}