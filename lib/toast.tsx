import toast from "react-hot-toast";
import { CheckCircle, XCircle, AlertTriangle, Info } from "lucide-react";

type ToastType = "success" | "error" | "warning" | "info";

interface ToastOptions {
  title: string;
  body?: string;
  type?: ToastType;
}

const styles: Record<ToastType, any> = {
  success: {
    icon: CheckCircle,
    border: "bg-green-600",
    bg: "bg-green-50",
    text: "text-green-900",
  },
  error: {
    icon: XCircle,
    border: "bg-red-600",
    bg: "bg-red-50",
    text: "text-red-900",
  },
  warning: {
    icon: AlertTriangle,
    border: "bg-yellow-600",
    bg: "bg-yellow-50",
    text: "text-yellow-900",
  },
  info: {
    icon: Info,
    border: "bg-blue-600",
    bg: "bg-blue-50",
    text: "text-blue-900",
  },
};

export const showToast = ({
  title,
  body,
  type = "info",
}: ToastOptions) => {
  const { icon: Icon, border, bg, text } = styles[type];

  toast.custom((t) => (
    <div
      className={`
        ${t.visible ? "animate-slide-in" : "animate-slide-out"}
        relative w-[360px] overflow-hidden rounded-xl
        ${bg}
        shadow-xl ring-1 ring-black/5
      `}
    >
      {/* Accent */}
      <div className={`h-1 w-full ${border}`} />

      <div className="flex gap-3 p-4">
        <Icon className={`h-6 w-6 ${text}`} />

        <div className="flex-1">
          <p className={`text-sm font-semibold ${text}`}>{title}</p>
          {body && (
            <p className="mt-1 text-sm text-gray-600 leading-snug">
              {body}
            </p>
          )}
        </div>

        <button
          onClick={() => toast.dismiss(t.id)}
          className="text-gray-400 hover:text-gray-600 transition"
        >
          ✕
        </button>
      </div>

      {/* Progress Bar */}
      <div className="absolute bottom-0 left-0 h-[2px] w-full bg-gray-200">
        <div
          className={`h-full ${border} animate-toast-progress`}
        />
      </div>
    </div>
  ));
};
