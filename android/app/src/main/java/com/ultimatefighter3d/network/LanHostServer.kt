package com.ultimatefighter3d.network

import kotlinx.coroutines.*
import java.io.*
import java.net.*
import java.util.concurrent.atomic.AtomicLong

class LanHostServer(
    val roomCode: String,
    private val gamePort: Int = 45454,
    private val discoveryPort: Int = 45455,
) {
    private var serverSocket: ServerSocket? = null
    private var udpSocket: DatagramSocket? = null
    private var guestSocket: Socket? = null
    private var guestWriter: BufferedWriter? = null
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val seq = AtomicLong(0L)

    fun getLocalHostIp(): String {
        val interfaces = NetworkInterface.getNetworkInterfaces() ?: return "0.0.0.0"
        for (intf in interfaces) {
            if (!intf.isUp || intf.isLoopback) continue
            for (addr in intf.inetAddresses) {
                if (addr is Inet4Address && !addr.isLoopbackAddress) {
                    return addr.hostAddress ?: continue
                }
            }
        }
        return "0.0.0.0"
    }

    fun start(onGuestMessage: (String) -> Unit, onGuestConnected: (String) -> Unit, onDisconnect: () -> Unit) {
        scope.launch {
            serverSocket = ServerSocket(gamePort)
            launchDiscoveryResponder()
            while (isActive) {
                val client = serverSocket?.accept() ?: break
                client.tcpNoDelay = true
                val reader = BufferedReader(InputStreamReader(client.getInputStream()))
                val writer = BufferedWriter(OutputStreamWriter(client.getOutputStream()))

                // Validate 6-digit room code before accepting player 2
                val handshake = reader.readLine() ?: ""
                if (handshake != "JOIN:$roomCode") {
                    writer.write("ERR:INVALID_ROOM_CODE\n")
                    writer.flush()
                    client.close()
                    continue
                }

                guestSocket = client
                guestWriter = writer
                writer.write("OK:HOST_READY\n")
                writer.flush()
                onGuestConnected(client.inetAddress.hostAddress ?: "guest")

                try {
                    while (isActive) {
                        val line = reader.readLine() ?: break
                        onGuestMessage(line)
                    }
                } finally {
                    onDisconnect()
                    client.close()
                }
            }
        }
    }

    private fun launchDiscoveryResponder() = scope.launch {
        udpSocket = DatagramSocket(discoveryPort).apply { broadcast = true }
        val buf = ByteArray(256)
        while (isActive) {
            val packet = DatagramPacket(buf, buf.size)
            udpSocket?.receive(packet) ?: break
            val msg = String(packet.data, 0, packet.length)
            if (msg == "UF3D_DISCOVER:$roomCode") {
                val reply = "UF3D_HOST:$roomCode:${getLocalHostIp()}:$gamePort".toByteArray()
                udpSocket?.send(DatagramPacket(reply, reply.size, packet.address, packet.port))
            }
        }
    }

    fun sendState(payloadJson: String) {
        val id = seq.incrementAndGet()
        scope.launch {
            try {
                guestWriter?.apply {
                    write("STATE:$id:$payloadJson\n")
                    flush()
                }
            } catch (_: IOException) {}
        }
    }

    fun stop() {
        scope.cancel()
        guestSocket?.close()
        serverSocket?.close()
        udpSocket?.close()
    }
}