#version 450

layout(location = 0) in vec3 inPos;
layout(location = 1) in vec3 inNormal;
layout(location = 2) in vec4 inColor;

layout(push_constant) uniform Push {
    mat4 mvp;
    vec4 camPos;
} push;

layout(location = 0) out vec3 fragWorldPos;
layout(location = 1) out vec3 fragNormal;
layout(location = 2) out vec4 fragColor;

void main() {
    gl_Position = push.mvp * vec4(inPos, 1.0);
    fragWorldPos = inPos;
    fragNormal = inNormal;
    fragColor = inColor;
}
