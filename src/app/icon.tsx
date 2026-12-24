import { ImageResponse } from "next/og";

export const size = {
  width: 64,
  height: 64,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FAF8F5",
          borderRadius: 16,
        }}
      >
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M8 40V22C8 13.1634 15.1634 6 24 6C32.8366 6 40 13.1634 40 22V40"
            stroke="#D94E28"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M14 40V23C14 17.4772 18.4772 13 24 13C29.5228 13 34 17.4772 34 23V40"
            stroke="#2C4A3E"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M13.5 27V39M13.5 32.5H17.5V39"
            stroke="#2C4A3E"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M34.5 27V39M34.5 32.5H30.5V39"
            stroke="#2C4A3E"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.5 28.5H28.5M24 28.5V39M20.5 39H27.5"
            stroke="#D94E28"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
